/**
 * Organic marginal-utility squad builder — the composing utility (Master-Plan P1).
 *
 * See docs/design/draft-composition-organic-masterplan.md §3. This composes the leaf functions into
 * the three action utilities the greedy builder chooses between each step: buy / sell / stop. PURE —
 * nothing is wired into the game/AI yet. Term SCALING/CALIBRATION is deliberately left simple here and
 * tuned in P3 against the dispersion metrics; P1 only fixes the STRUCTURE and its directional behaviour.
 *
 *   U_buy(p)  =  wWin·ΔStrength(p)  − wThrift·price(p)  − wSustain·wageStrain(p)  + wAsset·potential(p)
 *   U_sell(q) =  wThrift·saleValue(q)  − wWin·ΔStrength(q)  + wPatience·cashOptionGain
 *   U_stop    =  wPatience·cashOptionValue(state)
 *
 * ΔStrength is the KEY term: stat-derived quality damped by the per-discipline coverage curve, so a
 * player filling an UNDER-covered needed discipline is worth far more than one duplicating a covered
 * one — this is what stops "all stars" without any hard cap.
 */

import { cashOptionValue } from "@/lib/ai/organic-squad/cash-option-value";
import { classifyCompositionLane } from "@/lib/ai/organic-squad/composition-plan";
import { disciplineSupportFactor, marginalCoverageValue } from "@/lib/ai/organic-squad/coverage-curve";
import { lageHebung } from "@/lib/ai/organic-squad/discipline-need";
import { computePlayerQuality } from "@/lib/ai/organic-squad/quality";
import {
  CATEGORY_TO_AXIS,
  CORE_AXES,
  SOLIDE_THRESHOLD,
  type CoreAxis,
  type DisciplineCategory,
  type DisciplineNeed,
  type OrganicPlayerView,
  type OrganicTeamState,
} from "@/lib/ai/organic-squad/types";

/** A strong player that lands on no needed discipline still has some baseline value. */
const COVERAGE_FLOOR = 0.25;

/**
 * Env flag for ANPASSUNG B1 (identity-gate on the star premium, see identityFitFactor below).
 * Default OFF ("0"/unset) — main draft behaviour is bitidentical until this is flipped to "1".
 */
const IDFIT_ENABLED = process.env.OLY_DRAFT_IDFIT === "1";

/**
 * Env flag for ANPASSUNG B2 (convex, GM-scaled price strain, see priceStrain in buyUtility below).
 * Default OFF ("0"/unset) — main draft behaviour is bitidentical until this is flipped to "1".
 */
const STRAIN_ENABLED = process.env.OLY_DRAFT_STRAIN === "1";

/**
 * Env flag for ANPASSUNG A (cash-scaled fill-quality bonus, see buyUtility). The below-opt fill value
 * is otherwise tier-blind — a cheap Reserve body earns the same rotationValue as a Depth body, so the
 * linear price term always picks the cheapest, flooding rosters with Backup/Reserve. This makes the
 * fill value quality-aware (capped at core-grade so no star inflation) and cash-scaled so it fades to a
 * no-op exactly when a team can't afford Depth-grade bodies → no below-opt risk. Default OFF.
 */
/**
 * STANDARD AN, seit am Spielstand gemessen wurde, was er bringt.
 *
 * CHRIS: „ich will nicht dass die teams nur mit füllspielern aufgefüllt werden sondern eine gute
 * mischung aus stars, guten spielern und ergaenzungsspielern"
 *
 * Der Schalter lag seit dem Einbau auf AUS und war nirgends im Repo oder im Deploy gesetzt — die
 * Qualitaets-Pyramide existierte also, lief aber nie. Am Klon von Chris' Spielstand gemessen, ab
 * demselben Zustand nach dem Saisonwechsel und auf dem bereits reparierten Kaderziel:
 *
 *   aus                     Kader 337, Kaeufe 103, geliehen 161.3, liegengeblieben 37.2, stark 47
 *   COMPOSE+FILLQA an       Kader 337, Kaeufe 103, geliehen  79.2, liegengeblieben 20.7, stark 49
 *   zusaetzlich FILLQB      Kader 332, Kaeufe  98, geliehen 147.2, liegengeblieben 61.3, stark 56
 *
 * Die mittlere Zeile ist auf fast jeder Achse besser: gleiche Kadergroesse, gleiche Kaufzahl, halb
 * so viel Kredit, 17 Mio weniger totes Geld, zwei starke Zugaenge mehr. FILLQB bleibt deshalb AUS —
 * es kauft zwar die staerksten Kader (56 starke Zugaenge), erkauft das aber mit fuenf Spielern
 * weniger und doppelt so viel liegengebliebenem Geld, weil es das Kaderziel zusaetzlich trimmt.
 *
 * Mit "0" laesst sich der Schalter weiterhin ausschalten.
 */
const FILLQ_A_ENABLED = process.env.OLY_DRAFT_FILLQA !== "0";

/**
 * Env flag for ANPASSUNG PEAK (core-axis "one peak" front-load, see peakFrontLoadFactor / buyUtility).
 * A concentrated, cash-poor team divides its budget evenly per slot and never affords a single standout
 * in its own strong axis — all bodies land below the star line (SUPPORT_QUALITY_BASELINE), a flat pack
 * with no peak. This lets exactly ONE high-quality on-identity candidate draw on the team's discretionary
 * budget so a concentrated squad gets one real peak instead of a uniform mid pack. Self-limiting (fades
 * once a core-axis peak is on the roster), concentration-scaled (balanced teams unaffected), and it only
 * relaxes the PRICE side — the min-fill affordability guard in draft-builder is untouched, so there is no
 * roster-min risk. Default ON (validated on a full-league S1 A/B: concentrated squads gained one clear
 * core-axis peak, depth and the roster-min floor preserved, balanced teams barely moved). OLY_DRAFT_PEAK=0
 * disables it and restores the flat even-per-slot behaviour.
 */
const PEAK_ENABLED = process.env.OLY_DRAFT_PEAK !== "0";
/** Max extra effective per-slot budget the one core-axis peak may draw (effective multiplier ≤ 1 + this). */
const PEAK_FRONTLOAD_STRENGTH = 2.5;

/**
 * Reference effective cost of a Depth-grade body (~22-25 MW + capitalized wage). Used to gauge whether
 * a team's per-slot budget can afford Depth-grade fill (Anpassung A + B). Exported for draft-adapter B.
 */
export const DEPTH_REF_COST = 30;
/** Utility weight of the fill-quality bonus (Anpassung A). */
const FILL_QUALITY_VALUE = 30;

/**
 * Quality of a solid, rotation-grade CORE body — the line above which quality is a genuine "star
 * premium". Quality up to this is the BASE (every core/depth body provides it, valued by the breadth
 * coverage curve, UNGATED); only quality ABOVE this — the star/superstar premium — is gated by how
 * SUPPORTED its discipline is (disciplineSupportFactor). Set a notch above SOLIDE_THRESHOLD so the
 * mid-tier bulk (core/depth) is unaffected and the gate bites ONLY on stars/superstars: that is how
 * "a star needs 3–4 in its discipline or its effect fizzles" enters the model without suppressing the
 * whole draft — a lone star keeps full base body value but loses most of its premium.
 */
const SUPPORT_QUALITY_BASELINE = 68;

/**
 * Quality line a candidate must clear to count as the team's "standout" for the flag-gated PEAK front-load,
 * and the level the roster's best on-identity body must reach for the allowance to switch OFF (self-limiting).
 * Set a notch BELOW SUPPORT_QUALITY_BASELINE because a CONCENTRATED team's standout is a strong SINGLE-axis
 * specialist — `computePlayerQuality` need-weights across all four axes, so even a top specialist tops out
 * ~10 points under the all-rounder star line; using the 68 line would mean no affordable candidate ever
 * qualifies for a single-axis identity. This catches "the one who clearly stands out from the flat pack".
 */
const PEAK_QUALITY_FLOOR = SUPPORT_QUALITY_BASELINE - 10;

/**
 * Converts the budget-relative "price in slots" into a penalty comparable to ΔStrength (~0..90).
 * A player costing one whole remaining-OPT-slot of budget costs PRICE_SLOT_SCALE utility before wThrift.
 * This is the "Preis / Budget-Skala": a star is cheap to a rich/elite club (few slots, high budget/slot)
 * and expensive to a depth club (many slots, low budget/slot) — the driver of roster-SIZE variety.
 *
 * It is ALSO the sole "why not just buy the most expensive star" governor — there is NO artificial MW
 * ceiling. A high value makes the planner weigh a player's price against the club's ACTUAL cash: given
 * the current economy a ~50 MW body is usually the most a club will justify as its "star", and only a
 * genuinely rich/star-biased club (few slots, high budget/slot) organically reaches a 60-70 MW player.
 * The ceiling emerges from each club's money, not from a fixed cap. It also self-corrects OPT-fill: a
 * club that doesn't blow its budget on a star keeps more budget-per-slot, so its remaining cheap fills
 * stay cheap and it reaches OPT.
 */
const PRICE_SLOT_SCALE = 30;

/**
 * ANPASSUNG B2 convexity coefficient (see priceStrain in buyUtility): how steeply the price penalty
 * accelerates once a pick's priceInSlots exceeds the club's own starAppetite. 0 would fall back to the
 * plain linear priceInSlots; 0.35 makes a pick at 2× appetite cost ~1.35× as much strain per slot as a
 * pick right at appetite, growing further beyond that — steep enough to steer a poor/mid club off a
 * lone superstar without materially touching a rich/star-biased club whose picks rarely cross appetite.
 */
const PRICE_STRAIN_CONVEXITY = 0.35;

/**
 * Baseline value of a body for rotation/fatigue depth (≤12 deploy per matchday, fatigue), independent
 * of discipline coverage. Fades from full at an empty squad to 0 at optTarget, so teams fill toward
 * their (GM-modulated) OPT even once their needed disciplines are covered. Reaching OPT is a goal for
 * EVERY club (rotation) — the roster-SIZE variety comes from the differing optTarget itself (a flipper
 * like C-C wants ~14 bodies, an elite-small club ~9), NOT from some clubs under-filling. So this is set
 * strong enough to dominate the per-slot price of a cheap depth body, and weighted flat (not by wWin),
 * so even a low-ambition club reliably fills its bench toward its own OPT instead of hoarding cash.
 */
const ROTATION_VALUE = 92;

/**
 * Flat depth pull applied to EVERY buy while the roster is strictly below optTarget (drops to 0 at
 * opt). On top of the fading rotation term, this guarantees the last slots up to opt stay worth
 * filling with a cheap body even when its marginal strength is small — encoding "reach OPT is the
 * default, weaker individual players are acceptable". Big enough to clear a cheap filler's price/wage
 * and the (low, cash-comfortable) STOP value, but it vanishes exactly at opt so nobody overfills.
 */
const BELOW_OPT_FILL_FLOOR = 25;

/**
 * A player's real cost is the transfer price PLUS the recurring wage bill over its expected tenure.
 * Capitalizing ~this many seasons of salary into the effective cost is what makes the model weigh
 * "kann ich mir das Gehalt leisten" — an expensive-wage superstar costs far more than its fee, so a
 * club can't grab three of them without regard to affordability.
 */
const SALARY_CAPITALIZATION = 2;

/**
 * Modest additive nudge toward team-theme/identity fit (OrganicPlayerView.themeFit, 0..1, from
 * team-theme-composition-service via draft-adapter.computeThemeFit). Deliberately small relative to
 * ROTATION_VALUE (50) and typical wWin·ΔStrength magnitudes: theme should make identity VISIBLE in
 * the picks (tilt ties, nudge close calls toward the themed candidate) but never override
 * affordability (wThrift·price) or discipline need (ΔStrength). themeFit undefined ⇒ no term added.
 */
const THEME_FIT_VALUE = 12;

/**
 * Env flag OLY_DRAFT_COMPOSE (see draft-adapter.ts / composition-plan.ts). Nothing in THIS file reads
 * the env directly — the flag only controls whether `state.composition` is ever populated by the caller;
 * `compositionAdjustment` below is a pure no-op (returns 0) whenever it is undefined, so COMPOSE off is
 * bit-identical to before this term existed regardless of this file's code.
 */

/**
 * Soft utility bonus/malus from the EXPLICIT role-composition plan (ANPASSUNG COMPOSE, flag-gated
 * OLY_DRAFT_COMPOSE). Orthogonal to IDFIT/STRAIN/FILLQ: those shape WHICH player is best for a given
 * discipline/price; this only nudges WHICH TIER a pick should come from, so the greedy loop naturally
 * gravitates toward filling its own planned pyramid (see composition-plan.ts deriveCompositionCounts)
 * without any hard band filter, slot sequence, or stopUtility change. `state.composition` undefined
 * (COMPOSE off, or no plan for this team) ⇒ this returns 0 exactly, so buyUtility is untouched.
 */
// GENTLE nudge: the base organic economy already reaches opt, spreads within bands and keeps stars rare;
// an aggressive composition term wrecks those virtues. Keep the term small so it only lifts the cheap
// tail (Reserve → Depth/Backup) and grows Core toward Backup, WITHOUT overriding the base fill/price
// economy that gets teams to opt. The per-tier band-position fade is applied uniformly INCLUDING premium
// (superstar has no ceiling ⇒ treated as no fade) so it never makes stars relatively more attractive.
const COMPOSITION_VALUE = 20;
const COMPOSITION_OVERAGE_PENALTY = 8;
const COMPOSITION_OVERAGE_FLOOR = -16;
/** Fade of the fill bonus from band target to ceiling, so the cheaper end of a band wins (budget stretches). */
const COMPOSITION_TOPBAND_FADE = 0.5;
/**
 * Superstar-lane fill bonus (deficit > 0), used INSTEAD OF the normal COMPOSITION_VALUE for that one lane.
 * A Superstar is "nice to have, not a must" — only the handful of league-licensed teams (see
 * marquee-eligibility.ts) ever have a Superstar deficit at all (deficit <= 0 for everyone else, so this
 * never touches them), but even for a licensed team the base economy otherwise avoids 65+ MW bodies
 * entirely (they eat a huge share of the budget for one slot). A MODERATE bump — clearly above the normal
 * fill bonus so a licensed, affording team tends to actually buy it, but not so large that it becomes a
 * forced pick overriding affordability/discipline-fit — is what nudges realized league-wide Superstar count
 * from ~0 up to the intended "typically 2-3" without making it a hard requirement. Superstar has no
 * ceiling (brackets.superstar.ceilingMw is null) so there's no top-band fade to apply, unlike other lanes.
 * Tunable: raise toward COMPOSITION_VALUE*3 (~60) if measurement still shows licensed teams passing on
 * their Superstar; lower toward COMPOSITION_VALUE (~20, i.e. no special-case) if it over-fires.
 */
const COMPOSITION_SUPERSTAR_VALUE = 35;

function compositionAdjustment(player: OrganicPlayerView, state: OrganicTeamState): number {
  const comp = state.composition;
  if (!comp) return 0;
  const lane = classifyCompositionLane(player.marketValue, comp.brackets);
  // ALL tiers (incl. Star/Superstar and Reserve) take the normal deficit path so the plan's allocation is
  // actually realized. The ~2-3 (cap 5) league-licensed teams plan one Superstar (65+, aspirational ~75)
  // and get a moderate nudge to buy it — not a forced pick; Stars fill more broadly; poorer teams fill
  // their planned Reserve rotation bodies; and over-plan buys in any tier are discouraged. The affordability
  // waterfall already costs the premium slots into the plan, so a marquee buy no longer starves the roster
  // (below-opt safe).
  const deficit = comp.counts[lane] - comp.boughtTiers[lane];
  // deficit <= 0: tier already at/over target ⇒ gentle floored malus (never blocks a below-opt fill).
  if (deficit <= 0) return Math.max(COMPOSITION_OVERAGE_FLOOR, COMPOSITION_OVERAGE_PENALTY * deficit);
  // deficit > 0: fill bonus, mildly faded toward the band ceiling so the cheaper end of the band wins.
  if (lane === "superstar") return COMPOSITION_SUPERSTAR_VALUE; // no ceiling ⇒ no top-band fade
  const band = comp.brackets[lane];
  const price = Math.max(0, player.marketValue);
  if (band.ceilingMw != null && band.ceilingMw > band.targetMw) {
    const pos = clamp((price - band.targetMw) / (band.ceilingMw - band.targetMw), 0, 1);
    return COMPOSITION_VALUE * (1 - COMPOSITION_TOPBAND_FADE * pos);
  }
  return COMPOSITION_VALUE;
}

/**
 * Financial-distress SELL overrides (see sellUtility). A cash-strapped, over-salaried club must be able
 * to sell down even valuable players at a loss to raise cash + cut wages and refill cheaper — these
 * scale that behaviour and are gated by a distress factor that is ~0 when cash is healthy, so they never
 * make a solvent club fire-sale.
 */
// Bei voller Not fast die ganze Stärke-Bindung aufheben, damit ein cash-knappes/über-salariertes Team
// auch seinen TEURSTEN Star liquidiert (60 MW → 2–3 neue Spieler + Cash), statt ihn zu halten und unter
// dem Gehalt zu ersticken. Es gibt keine "Verkauf-unter-Min"-Policy — ein Verkauf drückt nur kurzfristig
// unter Min und wird sofort wieder aufgefüllt. Bei GESUNDEM Cash bleibt distress ~0 → kein Fire-Sale.
const SELL_DISTRESS_STRENGTH_DISCOUNT = 0.9; // max fraction of the strength-keeping waived at full distress
const SELL_DISTRESS_SALARY_RELIEF = 1.0; // weight on the capitalized wage relief a sale frees, under distress
/**
 * ANTICIPATION amplifier ("wenn Teams eh schon unter OPT sind und wenig Cash haben müssen sie eigentlich
 * verkaufen"): a club BELOW its OPT that is ALSO cash-tight faces a refill problem it must plan for — it
 * needs liquidity now to buy back cheaper toward OPT next window. So being under OPT lifts the distress
 * factor, but ONLY while cash is tight (cashHealth < 1). A below-OPT club with healthy cash should BUY,
 * not sell, so the amplifier is gated off there. Scales with how far below OPT the roster sits.
 */
const SELL_DISTRESS_UNDER_OPT_WEIGHT = 0.6;

// NOTE (deliberately no premium-price / MW-cap term): an earlier version subtracted a flat penalty for
// every MW above a knee, which is an artificial league-wide price ceiling — exactly what the design
// forbids (organic levers only, no hard/soft caps). Whether a star is "too expensive" must emerge from
// the club's own economy via the budget-relative PRICE_SLOT_SCALE term above, not from a fixed MW line.

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * ANPASSUNG B1 — identity-gate on the star PREMIUM (root cause: at an empty S1 roster every
 * discipline's coverage-gap is 1.0, so IDENTITY_WEIGHT/GAP_WEIGHT in discipline-need.ts wash the
 * identity signal out of needWeight and the FIRST/most-expensive pick is scored near identity-blind).
 * `identityAxisWeights` is the team's own NORMALIZED playstyle emphasis (pow/spe/men/soc, sums to 1;
 * see buildIdentityAxisWeights); 0.25 is the flat-equal share across 4 axes, so an axis at exactly
 * that share is a no-op (factor 1) — an axis the identity leans hard into scores up to 1.2, a purely
 * off-axis discipline (~0.15 share) scores down to ~0.46, and undersupplied input falls back to the
 * flat share too (no-op). Only multiplies the star EXCESS (see marginalStrength) — the base body value
 * is left alone so cheap/mid picks and the bracket pyramid are unaffected. Returns 1 (no-op) unless
 * OLY_DRAFT_IDFIT=1.
 */
const IDENTITY_FIT_FLAT_SHARE = 0.25;
const IDENTITY_FIT_EXPONENT = 1.5;
const IDENTITY_FIT_MIN = 0.4;
const IDENTITY_FIT_MAX = 1.2;

function identityFitFactor(
  category: DisciplineCategory,
  identityAxisWeights: Record<CoreAxis, number> | undefined,
): number {
  if (!IDFIT_ENABLED) return 1;
  const axis = CATEGORY_TO_AXIS[category];
  const weight = identityAxisWeights?.[axis] ?? IDENTITY_FIT_FLAT_SHARE;
  return clamp(
    Math.pow(weight / IDENTITY_FIT_FLAT_SHARE, IDENTITY_FIT_EXPONENT),
    IDENTITY_FIT_MIN,
    IDENTITY_FIT_MAX,
  );
}

/**
 * ANPASSUNG B4 (flag-gated OLY_DRAFT_IDFIT) — identity-axis TILT on ΔStrength for the whole player,
 * the decisive lever for "the expensive pick fits the team's axes". identityFitFactor above only gates
 * the star PREMIUM of individual needed disciplines; but WHICH player becomes a team's marquee is driven
 * by the plain need-weighted quality AVERAGE (+ an identity-blind specialist bonus), so a superstar
 * whose mass sits on OFF-identity axes still wins. This computes an alignment ratio between the team's
 * identity emphasis and the player's OWN axis-stat distribution (both sum-normalized ⇒ 1.0 when the
 * player is flat or the team has no identity), then tilts ΔStrength toward on-identity players and away
 * from off-identity ones. Emptiness-scaled so it only bites in the draft/rebuild regime (empty→sparse
 * roster) and fades to a pure no-op by EMPTINESS_REF players — a filled follow-season roster is untouched.
 */
const IDENTITY_TILT_STRENGTH = 1.8;
const IDENTITY_TILT_EMPTINESS_REF = 8;
const IDENTITY_TILT_MIN = 0.5;
const IDENTITY_TILT_MAX = 1.75;

function identityAxisTilt(player: OrganicPlayerView, state: OrganicTeamState): number {
  if (!IDFIT_ENABLED) return 1;
  const identity = state.identityAxisWeights;
  if (!identity) return 1;
  const axisSum = CORE_AXES.reduce((sum, axis) => sum + Math.max(0, player[axis]), 0);
  if (axisSum <= 0) return 1;
  // fit = Σ identityShare · playerShare · 4 → 1.0 at neutral, >1 aligned, <1 anti-aligned.
  const fit =
    CORE_AXES.reduce((sum, axis) => sum + (identity[axis] ?? 0) * (Math.max(0, player[axis]) / axisSum), 0) *
    CORE_AXES.length;
  const emptiness = clamp((IDENTITY_TILT_EMPTINESS_REF - state.rosterSize) / IDENTITY_TILT_EMPTINESS_REF, 0, 1);
  return clamp(1 + emptiness * IDENTITY_TILT_STRENGTH * (fit - 1), IDENTITY_TILT_MIN, IDENTITY_TILT_MAX);
}

/**
 * Marginal squad strength a player adds: stat quality × how much its "solide" disciplines are still
 * needed AND under-covered (via the coverage curve). Weighted average over the player's covered
 * needed disciplines; falls back to COVERAGE_FLOOR when the player covers no needed discipline.
 * When used for a SELL this is the strength that would be LOST by removing the player.
 */
export function marginalStrength(
  player: OrganicPlayerView,
  disciplineNeeds: DisciplineNeed[],
  needAxisWeights: Record<CoreAxis, number>,
  identityAxisWeights?: Record<CoreAxis, number>,
): number {
  const quality = computePlayerQuality(player, needAxisWeights);
  // Split quality into a plain-body BASE (valued by breadth) and a star PREMIUM (excess, gated by
  // how supported its discipline is — a lone star's premium fizzles). See SUPPORT_QUALITY_BASELINE.
  const base = Math.min(quality, SUPPORT_QUALITY_BASELINE);
  const excess = Math.max(0, quality - SUPPORT_QUALITY_BASELINE);
  let acc = 0;
  let weightSum = 0;
  for (const need of disciplineNeeds) {
    if ((player.disciplineRatings[need.disciplineId] ?? 0) > SOLIDE_THRESHOLD) {
      const coverage = marginalCoverageValue(need.coveredCount);
      const support = disciplineSupportFactor(need.coveredCount);
      // ANPASSUNG B1 (flag-gated, see identityFitFactor): the star premium is additionally scaled by
      // how central this discipline's axis is to the team's OWN identity — 1 (no-op) unless
      // OLY_DRAFT_IDFIT=1. base·coverage (breadth) is never touched by this gate.
      const idFit = identityFitFactor(need.category, identityAxisWeights);
      // base·coverage: breadth value of another body. excess·coverage·support·idFit: the star premium,
      // only realized when the discipline already carries support — peaks as the ~3rd body (sweet spot)
      // — and (when gated) further scaled by identity fit so an off-identity star's premium fizzles too.
      acc += need.needWeight * coverage * (base + excess * support * idFit);
      weightSum += need.needWeight;
    }
  }
  // No needed discipline covered: only the base body value survives (the premium is fully wasted
  // off-need — a star in a discipline you don't need is pointless), heavily damped by the floor.
  return weightSum > 0 ? acc / weightSum : base * COVERAGE_FLOOR;
}

/**
 * Soft OPT brake: the marginal player's strength is damped as the roster approaches and passes the
 * (GM-modulated) optTarget — a squad-level diminishing return on top of the per-discipline one. This
 * is the roster-SIZE governor: below opt it's ~1 (buy freely), around opt it halves, a couple slots
 * past opt it collapses so STOP wins. Elite-small teams (low opt) stop earlier, depth teams later.
 */
function rosterFullnessFactor(rosterSize: number, optTarget: number): number {
  const over = rosterSize - optTarget;
  return clamp(1 / (1 + Math.exp(1.6 * (over - 0.5))), 0, 1);
}

/** Salary hurts more when the team is already bleeding cash (negative sustainability margin). */
function wageStrain(player: OrganicPlayerView, state: OrganicTeamState): number {
  const bleed = Math.max(0, -state.forecast.sustainabilityMargin);
  const bleedFactor = clamp(bleed / Math.max(state.cashBuffer, 1), 0, 1);
  return Math.max(0, player.salary) * (1 + bleedFactor);
}

/**
 * Alignment of a player's stat mass with the team's identity axes: 1.0 neutral, >1 on-identity, <1 off.
 * Both distributions sum-normalized (identityAxisWeights already sums to 1; the player's axes are divided
 * by their own sum), ×4 so a clean single-axis match reads well above 1. Independent of the IDFIT gate —
 * used by the PEAK front-load and its self-limiting roster signal.
 */
export function identityAlignment(
  player: OrganicPlayerView,
  identityAxisWeights: Record<CoreAxis, number> | undefined,
): number {
  if (!identityAxisWeights) return 1;
  const axisSum = CORE_AXES.reduce((sum, axis) => sum + Math.max(0, player[axis]), 0);
  if (axisSum <= 0) return 1;
  return (
    CORE_AXES.reduce(
      (sum, axis) => sum + (identityAxisWeights[axis] ?? 0) * (Math.max(0, player[axis]) / axisSum),
      0,
    ) * CORE_AXES.length
  );
}

/**
 * Best quality among the current squad's on-identity bodies — the "does this team already have a peak in
 * its core axis" signal that makes the PEAK front-load self-limiting (it fires only until one is secured).
 * Returns 0 for an empty/off-identity squad. Cheap: O(squad) with squad ≤ ROSTER_MAX.
 */
export function computeCoreAxisPeakQuality(
  squad: OrganicPlayerView[],
  identityAxisWeights: Record<CoreAxis, number> | undefined,
  needAxisWeights: Record<CoreAxis, number>,
): number {
  let best = 0;
  for (const player of squad) {
    if (identityAlignment(player, identityAxisWeights) <= 1) continue;
    best = Math.max(best, computePlayerQuality(player, needAxisWeights));
  }
  return best;
}

/**
 * ANPASSUNG PEAK (flag-gated OLY_DRAFT_PEAK): multiplier on the candidate's effective per-slot budget so
 * ONE high-quality on-identity body can draw on the team's discretionary budget instead of the even
 * per-slot share — lifting a single standout above the flat pack. Returns 1 (no-op) unless the flag is on
 * AND the team is a concentrated identity, still below opt, has no core-axis peak yet, and the candidate is
 * itself a peak (quality above the star line) aligned to that identity. Scaled by identity concentration
 * and alignment, capped at 1 + PEAK_FRONTLOAD_STRENGTH. Only the price side is relaxed; the min-fill
 * affordability guard (draft-builder) still independently caps the absolute spend, so the peak stays
 * economy-scaled (a poorer team affords a smaller peak) and roster-min is never at risk.
 */
function peakFrontLoadFactor(player: OrganicPlayerView, state: OrganicTeamState): number {
  if (!PEAK_ENABLED) return 1;
  const identity = state.identityAxisWeights;
  if (!identity) return 1;
  if (state.rosterSize >= state.weights.optTarget) return 1; // only while building the squad
  if ((state.coreAxisPeakQuality ?? 0) >= PEAK_QUALITY_FLOOR) return 1; // already secured a standout
  const quality = computePlayerQuality(player, state.needAxisWeights);
  if (quality < PEAK_QUALITY_FLOOR) return 1; // not a standout — normal depth economics apply
  const fit = identityAlignment(player, identity);
  if (fit <= 1) return 1; // an off-identity peak gets no help
  const maxWeight = CORE_AXES.reduce((max, axis) => Math.max(max, identity[axis] ?? 0), 0);
  // Concentration: 0 at a balanced identity (~0.25 each), 1 at a strongly concentrated axis (≥0.6).
  const concentration = clamp((maxWeight - 0.25) / 0.35, 0, 1);
  if (concentration <= 0) return 1; // balanced teams don't force a peak
  const alignFactor = clamp((fit - 1) / 0.5, 0, 1);
  return 1 + PEAK_FRONTLOAD_STRENGTH * concentration * alignFactor;
}

/**
 * Utility of BUYING this free agent. Market value is used as PRICE only; budget-relativity comes
 * through wThrift (which rises for poorer teams), not from reading marketValue as quality.
 */
/** KAUF_RECHNUNG: so viel vom Preis fuehlt ein Klub mindestens, egal wie sicher der Wiederverkauf scheint. */
const MIN_PREIS_ANTEIL = 0.25;
const KERN_PLAETZE_VOLL = 3;
const KERN_PLAETZE_HALB = 8;

export function buyUtility(player: OrganicPlayerView, state: OrganicTeamState): number {
  const w = state.weights;
  const fullness = rosterFullnessFactor(state.rosterSize, w.optTarget);
  const deltaStrength =
    marginalStrength(player, state.disciplineNeeds, state.needAxisWeights, state.identityAxisWeights) *
    fullness *
    identityAxisTilt(player, state) *
    // DRAFT_ALTER: wer noch viele gute Jahre hat, zaehlt mehr. Ohne Stempel 1.
    (player.alterFaktor ?? 1) *
    // KAUF_RECHNUNG: ein fertiger Spieler hilft sofort. Ohne Stempel 1.
    (player.sofortFaktor ?? 1);
  // Budget-relative cost measured in remaining-OPT-slots of budget: transfer price + capitalized wage.
  const optSlotsRemaining = Math.max(1, w.optTarget - state.rosterSize);
  // ANPASSUNG PEAK (flag-gated): a qualifying single on-identity peak may draw on the team's discretionary
  // budget instead of the even per-slot share, so a concentrated squad affords one standout. No-op (factor
  // 1) for every other pick and whenever OLY_DRAFT_PEAK is off. The min-fill affordability guard in
  // draft-builder still independently caps the spend, so this only decides WHICH affordable pick wins.
  const budgetPerOptSlot = Math.max(1, ((state.budget ?? state.cash) * peakFrontLoadFactor(player, state)) / optSlotsRemaining);
  // KAUF_RECHNUNG: was er spaeter wieder einbringt, ist nicht verloren.
  const preisVoll = Math.max(0, player.preisAbloese ?? player.marketValue);
  const preis = player.wiederverkauf ? Math.max(preisVoll * MIN_PREIS_ANTEIL, preisVoll - player.wiederverkauf) : preisVoll;
  const effectiveCost = preis + Math.max(0, player.handgeld ?? 0) + SALARY_CAPITALIZATION * Math.max(0, player.salary);
  const priceInSlots = effectiveCost / budgetPerOptSlot;
  // ANPASSUNG B2 (flag-gated): once a single pick eats more than the GM's own "star appetite" worth of
  // slot-budget, the strain grows superlinearly instead of linearly — a rich/star-biased club (high
  // wWin ⇒ high appetite) is barely affected (its stars rarely exceed the appetite), a poor/mid club's
  // appetite is low so a big pick crosses it fast and gets punished hard, pushing its budget toward
  // mid-market instead of one lone superstar. priceStrain === priceInSlots (no-op) unless
  // OLY_DRAFT_STRAIN=1.
  const starAppetite = clamp(0.8 + 0.5 * w.wWin, 1.0, 2.2);
  // Season-safety: the convex strain only ramps in when there are enough open OPT-slots to spread the
  // budget across — i.e. the empty-roster DRAFT/rebuild regime, where a lone-superstar starves the
  // remaining slots. In a filled follow-season roster with only 1–2 slots to fill, a 60M marquee at
  // 80 cash is a legitimate single buy, so slotSpread → 0 fully disables the convex term and behaviour
  // falls back to the plain linear thrift strain. Full protection at ≥5 open slots, off at ≤2.
  const slotSpread = clamp((optSlotsRemaining - 2) / 3, 0, 1);
  const priceStrain = STRAIN_ENABLED
    ? priceInSlots * (1 + PRICE_STRAIN_CONVEXITY * slotSpread * Math.max(0, priceInSlots - starAppetite))
    : priceInSlots;
  const potential = Math.max(0, player.potential ?? 0);
  // Rotation/depth baseline: a fading part (full at an empty squad, 0 at optTarget) PLUS a flat
  // BELOW_OPT_FILL_FLOOR that holds as long as the roster is strictly under opt, then vanishes at opt.
  // The flat floor is what makes "reach OPT even with weaker individual players" the DEFAULT: near opt
  // the fading part is tiny, so without the floor a cheap depth body's small strength was cancelled by
  // its price and the club stopped 1–2 short; the floor keeps that last fill worthwhile. Going UNDER
  // opt for a stronger average is then an exception driven by the GM (elite/star bias lowers optTarget
  // itself), not the default.
  const belowOptFraction = Math.max(0, (w.optTarget - state.rosterSize) / Math.max(1, w.optTarget));
  const belowOpt = state.rosterSize < w.optTarget ? 1 : 0;
  const rotationValue = ROTATION_VALUE * belowOptFraction + BELOW_OPT_FILL_FLOOR * belowOpt;
  // ANPASSUNG A: cash-scaled fill-quality bonus — breaks the tier-blindness of rotationValue so a
  // Depth-grade body outranks a Reserve scrap for the same fill slot, WHEN the team can afford it.
  // Capped at SUPPORT_QUALITY_BASELINE (core-grade) so it never inflates star buys, and multiplied by
  // cashComfort (→0 when per-slot budget can't fund a Depth body) so cash-thin teams still take the
  // cheap body and reach opt — no below-opt risk. No-op unless OLY_DRAFT_FILLQA=1.
  const fillQualityBonus = FILLQ_A_ENABLED
    ? belowOpt *
      FILL_QUALITY_VALUE *
      (player.alterFaktor ?? 1) *
      clamp(Math.min(computePlayerQuality(player, state.needAxisWeights), SUPPORT_QUALITY_BASELINE) / SUPPORT_QUALITY_BASELINE, 0, 1) *
      clamp(state.cash / (optSlotsRemaining * DEPTH_REF_COST), 0, 1)
    : 0;
  const themeFitValue = THEME_FIT_VALUE * (player.themeFit ?? 0);
  // ANPASSUNG COMPOSE (flag-gated via state.composition, see compositionAdjustment above): soft nudge
  // toward the team's planned role pyramid. 0 whenever state.composition is undefined (COMPOSE off).
  const compositionValue = compositionAdjustment(player, state);
  // No MW-cap / premium term: "too expensive" is judged purely by wThrift·priceInSlots·PRICE_SLOT_SCALE
  // — the player's price measured against THIS club's actual budget-per-slot — so the star ceiling
  // emerges from each club's economy, not a fixed line.
  return (
    w.wWin * deltaStrength +
    rotationValue +
    fillQualityBonus -
    w.wThrift * priceStrain * PRICE_SLOT_SCALE -
    w.wSustain * wageStrain(player, state) +
    w.wAsset * potential +
    themeFitValue +
    compositionValue +
    // GELDVERLEIHER: Vermarktbarkeit zaehlt fuer die Cash Creators beim Kauf mit (`lib/ai/werbe-wahl.ts`), sonst fehlt das Feld.
    (player.werbeBonus ?? 0) +
    (player.bekanntBonus ?? 0) +
    (player.talentBonus ?? 0) +
    // TEAM_KERN: Zuschlag nach Kaderplatz; nur die drei teuersten fragen hart nach dem Kern (Signature-Spieler).
    kernWert(player, state) +
    planWert(player, state)
  );
}

/** STARTDRAFT MIT PLAN (K6, `kiDraftPlan`): Nutzen-Punkte je ganzer „Linie“, die ein Zugang in hinteren Disziplinen aufholt. */
const DISZIPLIN_PLAN_WERT = 160;

function planWert(player: OrganicPlayerView, state: OrganicTeamState): number {
  const plan = state.disziplinPlan;
  if (!plan || plan.anlauf <= 0) return 0;
  return DISZIPLIN_PLAN_WERT * plan.anlauf * lageHebung(player.disciplineRatings, plan.lage, plan.aufgegeben);
}

/** TEAM_KERN: Platz 1 bis 3 zaehlt voll (samt Signature-Zu- oder Abschlag), Platz 4 bis 8 halb, danach nur die normale Passung. */
function kernWert(player: OrganicPlayerView, state: OrganicTeamState): number {
  if (player.kernPlus == null && player.signaturWert == null) return 0;
  const werte = state.marktwerteAbsteigend ?? [];
  const zusatz = THEME_FIT_VALUE * (player.kernPlus ?? 0);
  if (player.marketValue >= (werte[KERN_PLAETZE_VOLL - 1] ?? 0)) return zusatz + (player.signaturWert ?? 0);
  return player.marketValue >= (werte[KERN_PLAETZE_HALB - 1] ?? 0) ? zusatz / 2 : 0;
}

/**
 * Utility of SELLING this rostered player. High when the sale value is attractive to a thrifty team
 * and the player sits in an already-covered discipline (low ΔStrength loss), plus the patience value
 * of the freed cash.
 */
export function sellUtility(player: OrganicPlayerView, state: OrganicTeamState): number {
  const w = state.weights;
  const strengthLoss = marginalStrength(
    player,
    state.disciplineNeeds,
    state.needAxisWeights,
    state.identityAxisWeights,
  );
  // Sale value = the NET proceeds the club actually banks, INCLUDING the open buyout/release clause
  // (netSaleProceeds = grossSalePrice − openBuyoutCost, threaded from the adapter using the SAME source
  // resolveTransfermarktSellProceeds the real sale execution credits to cash). Falls back to raw marketValue
  // when no clause / not a sell view (net == marketValue), so buy/draft views are unaffected. Clamped at 0
  // like before, so a clause that exceeds the price simply yields no sale value (never a negative reward).
  const saleValue = Math.max(0, player.netSaleProceeds ?? player.marketValue);
  const cashOptionGain =
    cashOptionValue({
      cash: state.cash + saleValue,
      cashBuffer: state.cashBuffer,
      forecast: state.forecast,
      boardRisk: state.boardRisk,
      rosterSize: Math.max(0, state.rosterSize - 1),
      optTarget: w.optTarget,
    }) - stopCashOptionValue(state);
  // Profit-flip term: unrealized gain over the club's own cost basis. A trader club (high wProfit)
  // actively sheds players it can flip at a gain — this can flip an otherwise-negative sell (a
  // needed but cheaply-bought, now-valuable body) into a sale; a loyal club (wProfit ~0) ignores it.
  // Undefined purchasePrice ⇒ unknown cost basis ⇒ no profit signal (draft/buy views are unaffected).
  const profit = player.purchasePrice != null ? Math.max(0, saleValue - player.purchasePrice) : 0;
  // Financial distress ("teuer eingekauft + teure Gehälter → Cash-Druck → auch mit Verlust verkaufen um
  // wieder aufzufüllen"): ~0 when cash is comfortably above the buffer, rising toward 1 as cash falls to
  // 0 or the forecast bleeds. Under distress an over-invested club must raise liquidity and shed wages
  // even at a strength/value loss — so it (a) discounts the strength it can no longer afford to keep and
  // (b) values the freed recurring WAGE bill — instead of hoarding a squad it can't pay for. Then it
  // refills cheaper (fewer expensive bodies → more depth toward OPT). Healthy clubs (distress ~0) keep
  // the pure profit/surplus behaviour.
  const cashHealth = state.cash / Math.max(state.cashBuffer, 1);
  const bleed = Math.max(0, -state.forecast.sustainabilityMargin) / Math.max(state.cashBuffer, 1);
  // Under-OPT anticipation: a roster below its OPT that is ALSO cash-tight (cashHealth < 1) must raise
  // liquidity to refill cheaper next window — being further below OPT lifts distress. Gated off when cash
  // is healthy (a below-OPT club with cash should buy, not sell).
  const underOpt = clamp((w.optTarget - state.rosterSize) / Math.max(1, w.optTarget), 0, 1);
  const underOptPressure = cashHealth < 1 ? SELL_DISTRESS_UNDER_OPT_WEIGHT * underOpt : 0;
  const distress = clamp((2 - cashHealth) / 2 + 0.5 * bleed + underOptPressure, 0, 1);
  const salaryRelief = SALARY_CAPITALIZATION * Math.max(0, player.salary);
  const effectiveStrengthLoss = strengthLoss * (1 - SELL_DISTRESS_STRENGTH_DISCOUNT * distress);
  return (
    w.wThrift * saleValue -
    w.wWin * effectiveStrengthLoss +
    w.wPatience * Math.max(0, cashOptionGain) +
    w.wProfit * profit +
    w.wSustain * SELL_DISTRESS_SALARY_RELIEF * salaryRelief * distress
  );
}

/** Shared cash-option-value evaluation at the current state (used by stop + sell delta). */
function stopCashOptionValue(state: OrganicTeamState): number {
  return cashOptionValue({
    cash: state.cash,
    cashBuffer: state.cashBuffer,
    forecast: state.forecast,
    boardRisk: state.boardRisk,
    rosterSize: state.rosterSize,
    optTarget: state.weights.optTarget,
  });
}

/**
 * Utility of STOPPING / banking cash this step. Grows as cash gets scarce, the forecast bleeds, board
 * risk rises, or the roster approaches its (GM-modulated) OPT — the organic saving + soft-OPT brake.
 */
export function stopUtility(state: OrganicTeamState): number {
  return state.weights.wPatience * stopCashOptionValue(state);
}

/**
 * VERKAUF ALS KOSTEN-NUTZEN-ABWAEGUNG (Chris 24.11., Regel-Stempel `verkaufSchwellen`, docs/design/verkauf-restgehalt-24-11.md
 * Abschnitt 9). Ersetzt mit dem Stempel die starre Gewinnmitnahme ab 1,1 x Marktwert und die Vertragsende-Schwellen: dieselbe
 * Verkaufsschleife (`planOrganicSellsForTeam`) waehlt je Schritt den Spieler mit dem groessten Vorteil und verkauft, solange der
 * Vorteil positiv ist. Alles in Credits (C):
 *
 *   Vorteil = Erloes − Haltewert − Ersatzrisiko − Wechselkosten + Gehaltsbilanz − Tiefenkosten + Liquiditaet − Marge − Verlustscheu
 *             + Ausgleich ± Bauchgefuehl
 *
 *   Erloes         = realisierter Preis (Angebot nach Angebot/Nachfrage, Leistung, Kaderdruck) − offenes Restgehalt.
 *   Haltewert      = MW x Leistungsanteil x Team-Bedeutung — was der Spieler DIESEM Team wert ist, gemessen am Preis, den ein
 *                    gleichwertiger Ersatz am Markt kostet (Kauf zum Marktwert).
 *     Leistungsanteil = 1 + 0,25 x (Leistungsfaktor − 1) bei Ueber-, 1 + 0,5 x (Leistungsfaktor − 1) bei Unterleistung. Der
 *                    Leistungsfaktor ist der Rang im eigenen MW-Bracket (Verkaufsfaktor ohne Marktlage): wer ueberperformt,
 *                    bringt mehr — aber nur ein Viertel davon gilt als bestaendig, der Rest als Form/Glueck. Ein Angebot, das NUR die Ueberleistung bezahlt, lohnt sich deshalb nicht.
 *     Team-Bedeutung  = Staerke im Team (Qualitaet nach den Achsen, die DIESES Team braucht) gegen den Median des Kaders:
 *                    darueber linear (Top-Spieler sind dem Team mehr wert als dem Markt), darunter fallend (Bankspieler weniger).
 *   Ersatzrisiko   = ERSATZ_RISIKO x Haltewert x max(1, Team-Bedeutung): keine Garantie, dass der Ersatz so gut passt; je wichtiger, desto teurer.
 *   Wechselkosten  = WECHSEL_GEHALT x Gehalt: Ersatz suchen, Handgeld, Eingewoehnung.
 *   Gehaltsbilanz  = Gehalt x (1 − Leistungsanteil x Team-Bedeutung): wer weniger bringt, als sein Gehalt kostet, spart beim Abgang
 *                    Gehalt (ein Ersatz mit demselben Wert kostet weniger); ein Leistungstraeger ist im Verhaeltnis billig.
 *   Tiefenkosten   = TIEFE_KOSTEN x ((Bedarf / (n − 1))^2 − (Bedarf / n)^2): Belastung je Spieler steigt mit weniger Koerpern
 *                    (Bedarf = Spieler je Spieltag laut Spielplan), mehr Ermuedung und Verletzungen bis zum Nachkauf. Klein bei 12
 *                    bis 14 Spielern, steil unter 8 — eine Kostenkurve, keine Grenze.
 *   Liquiditaet    = LIQUIDITAET x Druck x Erloes; Druck 1 in Finanznot (Kasse unter dem Puffer), dazwischen knapp bei Kasse (Kasse unter
 *                    Puffer bzw. halbem Jahresgehalt): Geld ist dann mehr wert, Marge und Verlustscheu fallen mit (1 − Druck).
 *   Ausgleich      = AUSGLEICH x min(Buchverlust der Runde, Gewinn dieses Abgangs): Team-Blick — wer schon unter Wert abgab, nimmt
 *                    einen Gewinn lieber mit, um das auszugleichen und sich neu aufzustellen (Chris 25.11.).
 *   Marge          = MARGE x Haltewert x Haltefreude(Team): ein Abschluss muss einen kleinen Gewinn ueber dem Wert bringen. Ehrgeizige
 *                    Teams (wWin) halten lieber, Haendler (wProfit) verkaufen lieber.
 *   Verlustscheu   = VERLUST x Verlust^2 / (Verlust + 4 C), Verlust = MW − Erloes: ein kleiner Verlust in C geht (Chris: „gerade wenn
 *                    das absolut kein grosser Verlust ist in Credits“), ein grosser kaum; in Finanznot keine.
 *   Bauchgefuehl   = ± BAUCHGEFUEHL x Haltewert, reproduzierbar aus Saat und Spieler: manche Teams zocken, manche halten.
 *
 * Zahlenbeispiele (Bedarf 8, Kader 12, Gehalt 0,27 x MW): Top-Spieler 10 C MW, Leistungsfaktor 1,2, Staerke 1,25 x Median: zu 11 C
 * bleibt er, zu 18 C geht er, die Linie liegt bei etwa 15,5 C. Mittelfeld 20 C, Leistung 1,0: geht ab etwa 1,1 x MW. Schwacher
 * Spieler 6 C MW, Leistung 0,67, Staerke 0,75 x Median: geht schon zu 4 C. Zahlen: Abschnitte 9 und 10 der Doku.
 */
export const VERKAUFS_ABWAEGUNG = {
  /**
   * Anteil der Ueber-/Unterleistung (Leistungsfaktor − 1), der als bestaendig gilt: Ueberleistung nur zu einem Viertel (vorsichtig
   * bewertet, ein Teil ist Form/Glueck — man verkauft hoch), Unterleistung zur Haelfte (wer ein Jahr unter seinem Bracket bleibt,
   * bestaetigt es eher).
   */
  LEISTUNG_OBEN: 0.25,
  LEISTUNG_UNTEN: 0.5,
  /** Team-Bedeutung oberhalb des Medians: Staerke-Verhaeltnis linear. */
  BEDEUTUNG_MAX: 1.6,
  /** Team-Bedeutung unterhalb des Medians: 1 − BEDEUTUNG_UNTEN x (1 − Verhaeltnis)^2, mindestens BEDEUTUNG_MIN. */
  BEDEUTUNG_UNTEN: 6,
  BEDEUTUNG_MIN: 0.35,
  ERSATZ_RISIKO: 0.025,
  WECHSEL_GEHALT: 0.15,
  TIEFE_KOSTEN: 4,
  /** Spieler je Spieltag, wenn der Spielplan nichts sagt (zwei Disziplinen, 4 bis 12, im Mittel etwa 8). */
  BEDARF_STANDARD: 8,
  LIQUIDITAET: 0.2,
  MARGE: 0.015,
  /** Bilanz-Ausgleich (Team-Blick): wer in dieser Runde schon unter Wert abgegeben hat, rechnet einen Gewinnverkauf um diesen Anteil des
   *  ausgeglichenen Buchverlusts hoeher an. */
  AUSGLEICH: 0.5,
  /** Verlustscheu: VERLUST x Verlust^2 / (Verlust + VERLUST_KNIE), Verlust = MW − Erloes in C (klein bei 1 bis 2 C, gross ab 5 C). */
  VERLUST: 0.5,
  VERLUST_KNIE: 4,
  BAUCHGEFUEHL: 0.06,
} as const;

export type VerkaufsAbwaegungEingabe = {
  marktwert: number;
  /** Realisierter Verkaufspreis (Angebot) bei einem Kader von `kaderVorher − 1`. */
  preis: number;
  restgehalt: number;
  gehalt: number;
  /** Verkaufsfaktor aus dem MW-Bracket (Leistung), ohne Marktlage; 1 ohne Rangliste. */
  leistungsFaktor: number;
  /** Staerke im Team gegen den Kader-Median (1 = Median). */
  staerkeVerhaeltnis: number;
  kaderVorher: number;
  spieltagsBedarf: number;
  finanznot: boolean;
  /**
   * Liquiditaetsdruck 0..1 (Team-Blick): 1 in Finanznot, dazwischen, wenn die Kasse unter dem Ziel aus Puffer und halbem Jahresgehalt
   * liegt (knapp bei Kasse). Skaliert Liquiditaet, Marge und Verlustscheu. Fehlt er, gilt `finanznot` (0 oder 1).
   */
  liquiditaetsDruck?: number;
  /** Buchbilanz der Runde bisher (Σ Erloes − MW der schon geplanten Abgaenge); negativ = schon unter Wert abgegeben. */
  buchBilanz?: number;
  /** Gewichte des Teams (Charakter). */
  wWin: number;
  wProfit: number;
  /** Reproduzierbarer Zufall 0..1 (0,5 = neutral). */
  zufall: number;
  /**
   * VERTRAGSWERT W (Stempel `vertragsPlan`, Chris 25.11., lib/contracts/vertragswert.ts): was der Vertrag beim Halten noch bringt —
   * Nutzen der offenen Jahre minus deren Gehalt laut Jahresplan plus Fortsetzung. Ist er gesetzt, ersetzt er Haltewert und
   * Gehaltsbilanz (die nur EIN Jahr Gehalt sahen, waehrend das Restgehalt alle Jahre abzog — die Doppelzaehlung). Verlustscheu und
   * Bilanz-Ausgleich messen dann den Preis gegen den Marktwert (das Restgehalt faellt beim Halten genauso an).
   */
  vertragswert?: number | null;
};

export type VerkaufsAbwaegung = {
  vorteil: number;
  erloes: number;
  halteWert: number;
  ersatzRisiko: number;
  wechselKosten: number;
  gehaltsBilanz: number;
  tiefenKosten: number;
  liquiditaet: number;
  marge: number;
  verlustScheu: number;
  ausgleich: number;
  bauchgefuehl: number;
  teamBedeutung: number;
  leistungsAnteil: number;
  /** W, wenn mit Vertragswert gerechnet wurde (sonst null). */
  vertragswert: number | null;
  /** Lore-Verschiebung in C (Stempel `kiLoreMarkt`), schon im `vorteil` enthalten; fehlt ohne Regel oder bei Passung 0. */
  lore?: number;
};

/** Team-Bedeutung aus dem Staerke-Verhaeltnis zum Kader-Median (siehe VERKAUFS_ABWAEGUNG). */
export function teamBedeutung(staerkeVerhaeltnis: number): number {
  const k = VERKAUFS_ABWAEGUNG;
  const x = Number.isFinite(staerkeVerhaeltnis) ? Math.max(0, staerkeVerhaeltnis) : 1;
  if (x >= 1) return Math.min(k.BEDEUTUNG_MAX, x);
  return Math.max(k.BEDEUTUNG_MIN, 1 - k.BEDEUTUNG_UNTEN * (1 - x) ** 2);
}

/** Belastung je Spieler bei `kader` Koerpern: (Bedarf / Kader)^2. */
export function kaderBelastung(kader: number, bedarf: number): number {
  return (bedarf / Math.max(0.5, kader)) ** 2;
}

/** Die Abwaegung fuer EINEN Spieler, rein (keine Spielstand-Lesung). */
export function verkaufsAbwaegung(e: VerkaufsAbwaegungEingabe): VerkaufsAbwaegung {
  const k = VERKAUFS_ABWAEGUNG;
  const mw = Math.max(0, e.marktwert);
  const gehalt = Math.max(0, e.gehalt);
  const erloes = e.preis - Math.max(0, e.restgehalt);
  const leistung = (Number.isFinite(e.leistungsFaktor) ? e.leistungsFaktor : 1) - 1;
  const leistungsAnteil = Math.max(0.2, 1 + (leistung >= 0 ? k.LEISTUNG_OBEN : k.LEISTUNG_UNTEN) * leistung);
  const bedeutung = teamBedeutung(e.staerkeVerhaeltnis);
  const halteWert = mw * leistungsAnteil * bedeutung;
  const ersatzRisiko = k.ERSATZ_RISIKO * halteWert * Math.max(1, bedeutung);
  const wechselKosten = k.WECHSEL_GEHALT * gehalt;
  const gehaltsBilanz = gehalt * (1 - leistungsAnteil * bedeutung);
  const bedarf = e.spieltagsBedarf > 0 ? e.spieltagsBedarf : k.BEDARF_STANDARD;
  const tiefenKosten = k.TIEFE_KOSTEN * (kaderBelastung(e.kaderVorher - 1, bedarf) - kaderBelastung(e.kaderVorher, bedarf));
  const druck = e.finanznot ? 1 : clamp(Number.isFinite(e.liquiditaetsDruck) ? (e.liquiditaetsDruck as number) : 0, 0, 1);
  const liquiditaet = k.LIQUIDITAET * druck * Math.max(0, erloes);
  const haltefreude = clamp(0.6 + 0.4 * e.wWin - 0.5 * (e.wProfit - 0.1), 0.25, 1.8);
  const marge = (1 - druck) * k.MARGE * halteWert * haltefreude;
  const verlust = Math.max(0, mw - erloes);
  const verlustScheu = ((1 - druck) * k.VERLUST * verlust * verlust) / (verlust + k.VERLUST_KNIE);
  const bilanz = Number.isFinite(e.buchBilanz) ? (e.buchBilanz as number) : 0;
  const ausgleich = bilanz < 0 ? k.AUSGLEICH * Math.min(-bilanz, Math.max(0, erloes - mw)) : 0;
  const bauchgefuehl = k.BAUCHGEFUEHL * halteWert * 2 * ((Number.isFinite(e.zufall) ? e.zufall : 0.5) - 0.5);
  const w = typeof e.vertragswert === "number" && Number.isFinite(e.vertragswert) ? e.vertragswert : null;
  if (w != null) {
    // Vertragswert: Netto (Preis − Restgehalt) gegen W. Das Gehalt steht in beiden — es hebt sich bis auf den Zeitwert auf.
    const verlustW = Math.max(0, mw - e.preis);
    const verlustScheuW = ((1 - druck) * k.VERLUST * verlustW * verlustW) / (verlustW + k.VERLUST_KNIE);
    const ausgleichW = bilanz < 0 ? k.AUSGLEICH * Math.min(-bilanz, Math.max(0, e.preis - mw)) : 0;
    const vorteilW =
      erloes - w - ersatzRisiko - wechselKosten - tiefenKosten + liquiditaet - marge - verlustScheuW + ausgleichW + bauchgefuehl;
    return {
      vorteil: vorteilW,
      erloes,
      halteWert,
      ersatzRisiko,
      wechselKosten,
      gehaltsBilanz: 0,
      tiefenKosten,
      liquiditaet,
      marge,
      verlustScheu: verlustScheuW,
      ausgleich: ausgleichW,
      bauchgefuehl,
      teamBedeutung: bedeutung,
      leistungsAnteil,
      vertragswert: w,
    };
  }
  const vorteil =
    erloes - halteWert - ersatzRisiko - wechselKosten + gehaltsBilanz - tiefenKosten + liquiditaet - marge - verlustScheu + ausgleich + bauchgefuehl;
  return {
    vorteil,
    erloes,
    halteWert,
    ersatzRisiko,
    wechselKosten,
    gehaltsBilanz,
    tiefenKosten,
    liquiditaet,
    marge,
    verlustScheu,
    ausgleich,
    bauchgefuehl,
    teamBedeutung: bedeutung,
    leistungsAnteil,
    vertragswert: null,
  };
}
