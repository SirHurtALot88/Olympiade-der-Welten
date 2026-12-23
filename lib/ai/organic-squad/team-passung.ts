/**
 * TEAM-PASSUNG OHNE DEN DRAFT-ADAPTER: Team-Geschichte (`computeThemeFit`) und Farbgewichte (`buildIdentityAxisWeights`). Eigene Datei, weil auch
 * der Scout-Lauf vor dem Draft sie liest (`lib/scouting/scout-ki-draft-ziel.ts`) und ein Import des Adapters dort einen Kreis schliesst.
 */
import {
  classifyIdentityQuotaRole,
  derivePlayerThemeTagsCached,
  isQuotaScopedTarget,
  themeTagSet,
  type TeamThemeCompositionRuntimeContext,
} from "@/lib/ai/team-theme-composition-service";
import type { CoreAxis } from "@/lib/ai/organic-squad/types";
import type { GameState, Player, Team, TeamIdentity } from "@/lib/data/olyDataTypes";

/**
 * Maps a team-theme-composition-service `themeTier` to a 0..1 fit signal for the organic model.
 * Ordered by how central the tier is to the club's IDENTITY (not its market-value/quality override
 * eligibility). GRADED tag overlap so identity shows through the FLAVOUR, not just a gender flag:
 * a themed dark-fantasy player (e.g. a succubus with Succubus/Temptress/SexyDemon tags) scores far
 * above a plain primary-tag match (e.g. any female), and an avoid-tag player (e.g. a Construct on a
 * dark team) is pushed out — while a strongly-themed off-primary player (e.g. a male incubus) can
 * still rank above a plain primary match, so the roster leans ~primary but carries real theme flavour.
 */
const THEME_PRIMARY_WEIGHT = 0.7;
const THEME_SECONDARY_WEIGHT = 0.3;
const THEME_SECONDARY_CAP = 2;
const THEME_SOFT_WEIGHT = 0.1;
const THEME_SOFT_CAP = 2;
/** An allowed-outsider tag (e.g. V-D's male animal "pets") makes an off-primary player acceptable. */
const THEME_OUTSIDER_WEIGHT = 0.3;
const THEME_AVOID_PENALTY = 0.6;

/**
 * The configured team strictness scales how hard the theme bites: a "hard" 95%-quota club (e.g. V-D)
 * must land nearly all themed picks, a "soft" club only leans. Multiplies the raw fit (which may go
 * negative via avoid tags), so hard clubs get a strong positive pull for themed players and a strong
 * negative push against avoid-tag players, while soft clubs get a gentle nudge.
 */
const THEME_STRICTNESS_MULT: Record<string, number> = { hard: 8.0, strong: 2.4, medium: 1.2, soft: 0.7 };

/**
 * Push (in rawFit units) applied to a QUOTA VIOLATOR while the roster is still below its hard quota
 * floor (e.g. a non-Construct for S-S's ~50% Bot quota, a non-Pirate for P-C's ~50% Crew quota). Same
 * magnitude as an avoid-tag hit, so a below-quota club actively prefers quota-fit bodies until the floor
 * is met — then it vanishes and non-quota depth flows normally. Bounded, never a hard block (a much
 * stronger off-quota player can still win), so the squad stays organic.
 */
const THEME_QUOTA_VIOLATE_PENALTY = 0.6;

/**
 * Graded per-(team, player) theme-fit signal (0..1) from actual tag overlap between the player's
 * derived theme tags and the team's target tag sets. Reuses derivePlayerThemeTags (race/class/
 * subclass/gender/trait/alignment) — no reinvented theme rules. Callers build `runtimeContext` ONCE
 * per team and pass it in per candidate. Returns undefined when the team has no theme target.
 */
/**
 * Treffer einer Tag-Liste in der (gemeinsam genutzten) Tag-Menge eines Spielers, je Menge und Liste gemerkt: die Ziel-Listen
 * der Teams sind feste Arrays, der Draft fragt dieselbe Paarung je KI-Pick und Kandidat erneut (Draft-Tempo 21.11.).
 */
const THEME_TREFFER_CACHE = new WeakMap<Set<string>, WeakMap<string[], number>>();
function zaehleThemeTreffer(tags: Set<string>, list: string[]): number {
  let jeListe = THEME_TREFFER_CACHE.get(tags);
  if (!jeListe) {
    jeListe = new WeakMap();
    THEME_TREFFER_CACHE.set(tags, jeListe);
  }
  let n = jeListe.get(list);
  if (n == null) {
    n = list.reduce((summe, tag) => (tags.has(tag) ? summe + 1 : summe), 0);
    jeListe.set(list, n);
  }
  return n;
}

export function computeThemeFit(
  gameState: GameState,
  team: Pick<Team, "teamId" | "name">,
  player: Player,
  runtimeContext: TeamThemeCompositionRuntimeContext,
): number | undefined {
  const target = runtimeContext.target;
  if (!target) return undefined;
  const tags = themeTagSet(derivePlayerThemeTagsCached(player));
  const countMatches = (list: string[]) => zaehleThemeTreffer(tags, list);

  // Harte Rassen-/Tag-Quote (S-S ~50% Construct, P-C ~50% Pirate): eine "counts"-Rolle zaehlt wie ein
  // Primary-Treffer (so wird der Top-/Bestpick garantiert quota-fit), ein "violates"-Kandidat wird
  // unterhalb der Mindestquote wie ein Avoid-Tag nach hinten gedraengt. Oberhalb der Quote neutral.
  const quotaScoped = isQuotaScopedTarget(target);
  let quotaPrimary = 0;
  let quotaViolatePenalty = 0;
  if (quotaScoped) {
    const role = classifyIdentityQuotaRole(player, target);
    const currentShare = runtimeContext.rosterShare?.primaryShare ?? 0;
    const belowMinimum = currentShare + 1e-9 < target.minimumShare;
    if (role === "counts") quotaPrimary = 1;
    else if (role === "violates" && belowMinimum) quotaViolatePenalty = 1;
  }

  const primaryMatch = countMatches(target.primaryThemeTags) > 0 || quotaPrimary > 0 ? 1 : 0;
  const secondaryMatches = Math.min(countMatches(target.secondaryThemeTags), THEME_SECONDARY_CAP);
  const softMatches = Math.min(countMatches(target.softPreferredTags), THEME_SOFT_CAP);
  // Quoten-Kern-Spieler (role="counts", z.B. ein menschlicher Pirat, der ueber die "Royal"-Sammelregel
  // zufaellig einen Avoid-Tag traegt) duerfen NICHT durch Avoid entwertet werden — sonst kanzelt der
  // Kollateral-Avoid die Quote. Spiegelt hardIdentityOverride aus calculateThemeCompositionScore.
  const avoidMatches = quotaPrimary > 0 ? 0 : countMatches(target.avoidTags);
  // Off-primary but explicitly allowed (e.g. a female-Amazon team's male animal pets): acceptable,
  // not preferred over themed primary players.
  const outsiderMatch = !primaryMatch && countMatches(target.allowedOutsiderTags) > 0 ? 1 : 0;

  // For a HARD-strictness QUOTA club, secondary/soft tags are FLAVOUR ON TOP OF the primary tag, not
  // standalone credit: an off-primary player must not earn theme pull just for sharing a secondary tag
  // (e.g. a non-Viking Berserker on a ~75%-Viking club). Otherwise, when the primary tag is RARE
  // (few cheap Vikings), strong off-primary secondary-sharers out-compete and drain the budget before
  // the quota is met. So off-primary players on a hard club get only the (small) allowed-outsider
  // credit minus avoid — reserving preference + budget for genuine primary-tag players. Softer clubs
  // keep the graded "leans toward flavour" behaviour where secondary tags count on their own.
  const hardQuota = target.strictness === "hard";
  const flavourCounts = hardQuota && !primaryMatch ? 0 : 1;
  const rawFit =
    THEME_PRIMARY_WEIGHT * primaryMatch +
    THEME_SECONDARY_WEIGHT * secondaryMatches * flavourCounts +
    THEME_SOFT_WEIGHT * softMatches * flavourCounts +
    THEME_OUTSIDER_WEIGHT * outsiderMatch -
    THEME_AVOID_PENALTY * avoidMatches -
    THEME_QUOTA_VIOLATE_PENALTY * quotaViolatePenalty;
  const strictnessMult = THEME_STRICTNESS_MULT[target.strictness] ?? 1;
  // May be negative (avoid) for hard clubs, so buyUtility actively pushes those players out. Ceiling
  // is generous (×THEME_FIT_VALUE downstream) so a HARD-strictness quota club (V-V ~75% Viking, V-D
  // ~95% female) pulls themed players strongly enough to act quota-like — a themed candidate then out-
  // scores a moderately-stronger off-theme one — while medium/soft clubs (low mult) stay a gentle tilt.
  return Math.min(6, Math.max(-2, strictnessMult * rawFit));
}

/** Team playstyle axis emphasis from identity.pow/spe/men/soc, normalized to sum 1 (fallback equal). */
export function buildIdentityAxisWeights(identity: TeamIdentity | null | undefined): Record<CoreAxis, number> {
  const raw: Record<CoreAxis, number> = {
    pow: Math.max(0, identity?.pow ?? 0),
    spe: Math.max(0, identity?.spe ?? 0),
    men: Math.max(0, identity?.men ?? 0),
    soc: Math.max(0, identity?.soc ?? 0),
  };
  const sum = raw.pow + raw.spe + raw.men + raw.soc;
  if (sum <= 0) return { pow: 0.25, spe: 0.25, men: 0.25, soc: 0.25 };
  return { pow: raw.pow / sum, spe: raw.spe / sum, men: raw.men / sum, soc: raw.soc / sum };
}
