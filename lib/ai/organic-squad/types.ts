/**
 * Organic marginal-utility squad builder — shared contracts (Master-Plan P1).
 *
 * See docs/design/draft-composition-organic-masterplan.md. This module holds PURE domain types,
 * constants, and the function contracts the utility model is composed from. NOTHING here is wired
 * into the game/AI yet (P1 = pure functions + tests, no behaviour change). The composition
 * (buy/sell/stop utility) lives in ./utility.ts; the leaf functions live in their own files.
 *
 * North star (docs): team identity must be visible in "save vs. spend" AND in the picks;
 * composition emerges from these terms under only two hard blockers (roster ∈ [8,14], cash ≥ buffer).
 *
 * Quality is derived PURELY from stats — POW/SPE/MEN/SOC + discipline skill counts. `mvs`/`ovr` are
 * null/unreliable at draft time and MUST NOT be used as quality. Market value is PRICE only.
 */

import type { LeagueMarketBrackets, MarketBracketLane } from "@/lib/ai/market-pick-engine/market-brackets";
import { KADER_BASIS } from "@/lib/resolve/kader-regel";

/** The four core attributes, each 0–100. */
export type CoreAxis = "pow" | "spe" | "men" | "soc";

/** Discipline categories map 1:1 onto core axes: power→pow, speed→spe, mental→men, social→soc. */
export type DisciplineCategory = "power" | "speed" | "mental" | "social";

export const CORE_AXES: readonly CoreAxis[] = ["pow", "spe", "men", "soc"];

/** power→pow, speed→spe, mental→men, social→soc. */
export const CATEGORY_TO_AXIS: Record<DisciplineCategory, CoreAxis> = {
  power: "pow",
  speed: "spe",
  mental: "men",
  social: "soc",
};

/** Discipline skill strictly above this counts as "solide" coverage. */
export const SOLIDE_THRESHOLD = 60;
/** Discipline skill strictly above this counts as a "specialist". */
export const SPECIALIST_THRESHOLD = 80;

/**
 * Hard roster blockers (the only ones). 8 / 14 ohne Kader-Regel; mit der Regel "plus2" (lib/resolve/kader-regel.ts) 10 / 16 -- die Rechenwege
 * nehmen dann `rosterMinFuer(plus)` / `rosterMaxFuer(plus)` mit `kaderPlusFuer(gameState)` bzw. `identity.kaderPlus`.
 */
export const ROSTER_MIN = KADER_BASIS.min;
export const ROSTER_MAX = KADER_BASIS.max;
export const rosterMinFuer = (plus: number): number => ROSTER_MIN + plus;
export const rosterMaxFuer = (plus: number): number => ROSTER_MAX + plus;

/**
 * Minimal player view the utility model needs. Sourced from the domain `Player`
 * (coreStats + disciplineRatings) — NOT from the transfer-market item's mvs/ovr.
 */
export type OrganicPlayerView = {
  playerId: string;
  /** 0–100 core attributes. */
  pow: number;
  spe: number;
  men: number;
  soc: number;
  /** disciplineId → skill 0–100 (from player.disciplineRatings). */
  disciplineRatings: Record<string, number>;
  /** Transfer PRICE only — never used as a quality signal. */
  marketValue: number;
  /** KI_KLUB_WISSEN: `marketValue` ist geschätzt; hier der echte Preis, nur für die Reserve der billigsten Plätze. Fehlt = `marketValue`. */
  reservePreis?: number;
  /**
   * KI_KLUB_WISSEN (23.12.): der vor dem Kauf erfragte echte Preis. Er gilt NUR als Ja/Nein-Grenze der Kasse und fuer die Buchung; gewaehlt wird weiter nach
   * der Schaetzung (`marketValue`). Fehlt = `marketValue`.
   */
  kaufPreis?: number;
  /**
   * KB1a (19.12., Stempel kaeuferGebot): der Preis, zu dem der Kauf gerechnet wird, wenn er NICHT der Marktwert ist (Ablöse eines Spielers
   * fremder Teams). Nur `buyUtility` liest ihn (Kostenterm); Tier, Bedarf und alles andere bleiben am Marktwert. Fehlt er, gilt `marketValue`
   * (bit-gleich zu vorher).
   */
  preisAbloese?: number;
  /** Per-season salary. */
  salary: number;
  /**
   * KAUF HALTBAR (Stempel `kaufHaltbar`, 21.12.): geschaetztes Handgeld (einmalig bei Unterschrift, aus der Kasse und durch die Vorstands-Freigabe wie die Abloese). Der Planer zaehlt es zur
   * Abloese (Paket aus Abloese, Handgeld und Gehalt). Fehlt es, gilt 0 (bit-gleich zu vorher).
   */
  handgeld?: number;
  /**
   * What the club PAID for this player (roster entry purchasePrice). Basis for the profit-flip term in
   * sellUtility: profit = max(0, marketValue − purchasePrice). Undefined ⇒ unknown cost basis ⇒ NO
   * profit signal (the sell term contributes 0), so buy/draft views that never carry a cost basis are
   * unaffected. PRICE dimension only — never a quality signal.
   */
  purchasePrice?: number;
  /**
   * NET sale proceeds INCLUDING the open buyout/release clause (Ausstiegsklausel): the ground-truth cash
   * the club actually banks on a sale = grossSalePrice − openBuyoutCost, mirroring
   * resolveTransfermarktSellProceeds (lib/market/transfermarkt-sell-proceeds.ts) which the real sale
   * execution credits to team cash. sellUtility scores saleValue (and the profit-flip term) against THIS,
   * not raw marketValue, so the SELL decision matches what the club nets. May be < marketValue (a clause is
   * owed on the sale) and even negative (clause exceeds the price). Undefined ⇒ no clause / not a sell view
   * ⇒ sellUtility falls back to marketValue (net == marketValue), so buy/draft views stay unaffected.
   */
  netSaleProceeds?: number;
  /** DRAFT_ALTER (Stempel `kiDraftAlter`): Faktor auf den Stärke-Nutzen nach Alter und Klub-Charakter. Nur im Startdraft, fehlt = 1. */
  alterFaktor?: number;
  /** DRAFT_ALTER: Nutzen-Punkte für junge Spieler mit Luft zum Potenzial. Nur im Startdraft, fehlt = 0. */
  talentBonus?: number;
  /** Build-for-future signal (potential). Null if unknown. */
  potential?: number | null;
  /**
   * Team-identity/theme fit for THIS candidate against THIS team, 0..1: 1 = perfect primary-theme
   * match (race/class/subclass/gender/trait tags the club is themed around, e.g. "succubus/female/
   * undead"), 0 = no signal (team has no theme target, or player is a plain outsider/avoid tag).
   * Derived from lib/ai/team-theme-composition-service.ts (calculateThemeCompositionScore themeTier),
   * NOT reinvented here — see draft-adapter.ts computeThemeFit. Undefined ⇔ 0 (no theme signal).
   */
  themeFit?: number;
  /** KAUF_RECHNUNG (01.01.): erwarteter Wiederverkaufserloes in C, mindert den gefuehlten Preis. Nur beim Bieten, fehlt = 0. */
  wiederverkauf?: number;
  /** KAUF_RECHNUNG: ein fertiger Spieler hilft sofort, Faktor auf seinen Staerke-Nutzen. Fehlt = 1. */
  sofortFaktor?: number;
  /** GELDVERLEIHER (22.12.): Kaufwert-Zuschlag fuer Vermarktbarkeit, nur bei den Cash Creators gesetzt. */
  werbeBonus?: number;
  /** KI_SCOUT_ZIEL (23.12.): kleiner Kaufwert-Zuschlag fuer gescoutete Spieler, nur im Startdraft. */
  bekanntBonus?: number;
  /** TEAM_KERN (23.12.): Kern-Zusatz in Passungspunkten, voll auf Platz 1 bis 3, halb bis Platz 8. Nur im Draft. */
  kernPlus?: number;
  /** TEAM_KERN: Zu- oder Abschlag, falls der Kandidat einer der drei teuersten im Kader wuerde. Nur im Draft. */
  signaturWert?: number;
};

/** A discipline definition (id + which core axis it loads on). */
export type OrganicDiscipline = {
  id: string;
  category: DisciplineCategory;
};

/**
 * Per-discipline need for a team: how much it wants this discipline and how covered it already is.
 * Feeds both quality weighting (which axes matter) and the coverage curve (diminishing returns).
 */
export type DisciplineNeed = {
  disciplineId: string;
  category: DisciplineCategory;
  /** 0–1: identity/roster-gap driven importance of this discipline for this team. */
  needWeight: number;
  /** Players currently in the squad with skill > SOLIDE_THRESHOLD in this discipline. */
  coveredCount: number;
};

/**
 * Utility weights derived from identity (base character) + GM (handwriting on top).
 * All weights ≥ 0. `optTarget` is the soft, GM-modulated roster target within [ROSTER_MIN, ROSTER_MAX].
 */
export type OrganicUtilityWeights = {
  /** Appetite for marginal squad strength (spend-to-win). */
  wWin: number;
  /** Cost aversion (value/thrift) — the systemic value-tilt. */
  wThrift: number;
  /** Sensitivity to wage/cash-flow sustainability. */
  wSustain: number;
  /** Appetite for potential/future value. */
  wAsset: number;
  /** Value of holding cash (patience/saving). */
  wPatience: number;
  /**
   * Appetite for realizing a profit flip on a sell: multiplies max(0, marketValue − purchasePrice) in
   * sellUtility. Derived from GM `sellForProfitAggression` — a trader club (high) actively sells players
   * it can flip at a gain, a loyal/stable club (low ⇒ ~0) barely reacts to unrealized profit.
   */
  wProfit: number;
  /** Soft roster target (STOP grows attractive as roster approaches it), clamped to [8,14]. */
  optTarget: number;
};

/** Identity fields the weight derivation reads (0–100 management scale). */
export type OrganicIdentityInput = {
  ambition: number;
  finances: number;
  boardConfidence: number;
  harmony: number;
  playerOpt: number;
  /** Verschiebung der Kader-Regel der Saison (0 oder 2): Minimum und Maximum der Klammer um `optTarget`. */
  kaderPlus?: number;
  /** MINDESTKADER +1 (21.12.): Zusatz nur auf das Minimum, siehe `kaderMinExtraFuer`. */
  kaderMinExtra?: number;
};

/** GM bias fields the weight derivation reads (1–10 scale, neutral 5). All optional. */
export type OrganicGmBiasInput = Partial<{
  starPriority: number;
  valuePriority: number;
  cashPriority: number;
  riskTolerance: number;
  rosterDepthPreference: number;
  eliteSmallRosterPreference: number;
  loyaltyBias: number;
  wageSensitivity: number;
  sellForProfitAggression: number;
  shortContractPreference: number;
  longContractPreference: number;
}>;

/** Rolling cash-flow forecast for sustainability + cash option value. */
export type CashFlowForecast = {
  /** cash − salary + expectedPrize + sponsor + facilityNet + netTransfer. */
  projectedSeasonEndCash: number;
  /** projectedSeasonEndCash − cashBuffer; negative = bleeding cash. */
  sustainabilityMargin: number;
};

/** Team economic state snapshot the utility model reads. */
export type OrganicTeamState = {
  cash: number;
  /**
   * Runde 2 / Chris 22.11. (Punkt 11b): was der Vorstand fuer Ablosen noch freigibt (`kaufRahmen().grenzeFuer`). Der Kauf-Nutzen misst den
   * Preis eines Spielers am Budget JE PLATZ bis Opt; ohne dieses Feld stand dort die Kasse, die Quote liess die teuren Einzelkaeufe aber
   * nicht zu: das Team gab den Topf fuer wenige Stars aus und blieb bei 10 bis 11 Spielern. Fehlt es, gilt `cash` (Saison 1, ohne Quote).
   */
  budget?: number;
  cashBuffer: number;
  salaryTotal: number;
  rosterSize: number;
  /** 0–1: board pressure (1 − normalized boardConfidence); higher → cash is more precious. */
  boardRisk: number;
  forecast: CashFlowForecast;
  weights: OrganicUtilityWeights;
  /** Per-discipline need + coverage for the current squad. */
  disciplineNeeds: DisciplineNeed[];
  /** STARTDRAFT MIT PLAN (K6): Lage je Disziplin gegen das Liga-Feld; fehlt = kein Zuschlag (bit-gleich). */
  disziplinPlan?: { lage: import("@/lib/ai/organic-squad/discipline-need").DisziplinLage[]; aufgegeben: ReadonlySet<string>; anlauf: number };
  /** Need weight per core axis (0–1), derived from disciplineNeeds; used by quality scoring. */
  needAxisWeights: Record<CoreAxis, number>;
  /**
   * NORMALIZED team-identity axis weights (pow/spe/men/soc of TeamIdentity, summing to 1 — see
   * buildIdentityAxisWeights in draft-adapter.ts). NOT the need-weights above: this is the team's own
   * playstyle emphasis, used only to gate the star PREMIUM in marginalStrength behind
   * `OLY_DRAFT_IDFIT` (see utility.ts identityFitFactor). Optional so pre-existing callers/tests that
   * don't pass it are unaffected (undefined ⇒ treated as the flat 0.25-per-axis default ⇒ no-op gate).
   */
  identityAxisWeights?: Record<CoreAxis, number>;
  /**
   * Best quality among the CURRENT squad's on-identity bodies (see computeCoreAxisPeakQuality in
   * utility.ts). Only read by the flag-gated PEAK front-load to make it self-limiting — once a core-axis
   * peak is on the roster the front-load stops. Optional so pre-existing callers/tests are unaffected
   * (undefined ⇒ treated as 0 ⇒ the front-load may still fire, which is the intended draft-from-empty case).
   */
  coreAxisPeakQuality?: number;
  /** TEAM_KERN: Marktwerte des Kaders, teuerste zuerst; bestimmt den Kaderplatz eines Kandidaten. Nur mit `kernPlus`/`signaturWert` gelesen. */
  marktwerteAbsteigend?: number[];
  /**
   * Optional EXPLICIT role-composition plan (flag-gated OLY_DRAFT_COMPOSE — see draft-adapter.ts
   * planOrganicDraftForTeam / lib/ai/organic-squad/composition-plan.ts). Feeds the soft compositionValue
   * term in utility.ts buyUtility: a pick earns a bonus while its own tier still sits under `counts`, a
   * malus once `boughtTiers` for that tier has reached/passed it. Undefined ⇒ the term contributes 0
   * (bit-identical to before this flag existed). `counts` is the TOTAL target tier pyramid for the
   * finished roster (existing + planned); `boughtTiers` starts at the starting-squad's tier counts and is
   * incremented in place by draft-builder.ts after every buy.
   */
  composition?: {
    counts: Record<MarketBracketLane, number>;
    brackets: LeagueMarketBrackets;
    boughtTiers: Record<MarketBracketLane, number>;
  };
};

/** Utility-model helper: count disciplines in a player's ratings strictly above a threshold. */
export function countDisciplinesAbove(
  disciplineRatings: Record<string, number>,
  threshold: number,
): number {
  let count = 0;
  for (const value of Object.values(disciplineRatings)) {
    if (value > threshold) count += 1;
  }
  return count;
}
