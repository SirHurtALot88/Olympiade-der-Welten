/**
 * Organic squad builder — gameState adapter (Master-Plan P2 wiring layer).
 *
 * Maps the live domain model (Player, TeamIdentity, GM bias, team economy, disciplines) into the pure
 * utility inputs and runs buildOrganicSquadPlan. Kept separate from the pure engine so the engine stays
 * gameState-free and testable. This module reads gameState but MUTATES NOTHING — callers apply the
 * returned decisions. Flag-gated at the call site (OLY_ORGANIC_SQUAD_BUILDER); default OFF.
 *
 * Forecast economy inputs (expected prize / sponsor / facility / transfer) are conservative at draft
 * time and are refined in P3 — the P2 goal is the emergent buy/stop/coverage behaviour, not exact cash.
 */

import { buildIdentityAxisWeights, computeThemeFit } from "@/lib/ai/organic-squad/team-passung";
import { gemerkt, gemerktJe, merkerAktiv } from "@/lib/foundation/rechen-merker";
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { preisWertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { marktAbgabeFuer } from "@/lib/market/abgabe-aufloesung";
import { abgabeAufloesungAktivFuer } from "@/lib/resolve/abgabe-aufloesung";
import { selbstAngebotAuslandFuer } from "@/lib/contracts/selbstangebot-spielstand";
import { kiDraftKleinBudgetFuer } from "@/lib/resolve/ki-draft-klein-budget";
import { kaufHaltbarAktivFuer } from "@/lib/resolve/kauf-haltbar";
import { handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";
import { baueStoryKontext, ladeSpielerOptik, loreMarktAktiv, loreMarktPassung, loreVerkaufsAnpassung, storyAktiv, storyDelta } from "@/lib/ai/organic-squad/draft-story";
import { projectCashFlow } from "@/lib/ai/organic-squad/cash-flow-forecast";
import { classifyCompositionLane, deriveCompositionCounts } from "@/lib/ai/organic-squad/composition-plan";
import { computeDisciplineNeeds, deriveNeedAxisWeights, ligaMittelfeld, type LageDisziplin } from "@/lib/ai/organic-squad/discipline-need";
import { kiDraftPlanAktivFuer } from "@/lib/resolve/ki-draft-plan";
import { kiStufenProfilFuer } from "@/lib/ai/ki-stufe-werte";
import { draftKaderBank } from "@/lib/ai/organic-squad/draft-bank";
import { kiDraftBankFuer } from "@/lib/resolve/ki-draft-bank";
import { kiStufeFuer } from "@/lib/resolve/ki-stufen";
import { draftAlterGewicht, draftAlterWerte } from "@/lib/ai/organic-squad/draft-alter";
import { alterVonSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import { kiDraftAlterAktivFuer } from "@/lib/resolve/ki-draft-alter";
import { getLeagueOf } from "@/lib/season/league-split";
import {
  deriveLeagueSuperstarLicenses,
  MARQUEE_TARGET_MW_FLOOR,
  type MarqueeLicenseTeamInput,
} from "@/lib/ai/organic-squad/marquee-eligibility";
import {
  buildOrganicSquadPlan,
  createOrganicPlanStepState,
  istKaderplanSchalterAn,
  kaderplanRahmen,
  type KaderplanProtokoll,
  type OrganicBuyDecision,
  type OrganicSquadPlanInput,
} from "@/lib/ai/organic-squad/draft-builder";
import { computeTeamSalaryCeiling } from "@/lib/ai/organic-squad/salary-ceiling";
import {
  ROSTER_MAX,
  rosterMaxFuer,
  rosterMinFuer,
  type CoreAxis,
  type OrganicDiscipline,
  type OrganicGmBiasInput,
  type OrganicIdentityInput,
  type OrganicPlayerView,
  type OrganicTeamState,
  type OrganicUtilityWeights,
} from "@/lib/ai/organic-squad/types";
import {
  DEPTH_REF_COST,
  sellUtility,
  VERKAUFS_ABWAEGUNG,
  verkaufsAbwaegung,
  type VerkaufsAbwaegung,
} from "@/lib/ai/organic-squad/utility";
import { resolveMatchdayPlayerDemand } from "@/lib/fatigue/matchday-player-demand";
import { wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import { computePlayerQuality } from "@/lib/ai/organic-squad/quality";
import { deriveUtilityWeights, resolveRenewalContractLength } from "@/lib/ai/organic-squad/weights";
import { draftUnit } from "@/lib/ai/market-pick-engine/slot-sequence";
import { buildLeagueMarketBrackets, quantilePrice, type MarketBracketLane } from "@/lib/ai/market-pick-engine/market-brackets";
import type { GameState, Player, PlayerPotentialRecord, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { GM_OPT_SENKUNG_MAX, getTeamGeneralManager, gmKaderOptAnpassung } from "@/lib/foundation/team-general-managers";
import { istKiGeldKlub, kiGeldKaderZiel, KI_OFFENSIV_PLATZ_ANTEIL, kiGeldGehaltsGrenze, kiGeldOffensiv, kiGeldRuecklage, kiGeldSterne } from "@/lib/ai/ki-geld-ziel";
import { istFensterAufOpt } from "@/lib/market/transferfenster-gemeinsam";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";
import { baueKiSichtKontext, kiSichtAufSpieler, type KiSichtKontext } from "@/lib/ai/ki-nebel";
import { kiScoutZielAktivFuer } from "@/lib/resolve/ki-scout-ziel";
import { teamKernAktivFuer } from "@/lib/resolve/team-kern";
import { kernDeckel, kernPlus, signaturWert } from "@/lib/ai/organic-squad/team-kern-draft";
import { ladeKernBild } from "@/lib/ai/organic-squad/team-kern-bild";
import { teamKernVon } from "@/lib/foundation/team-kern";
import { kiBekanntNutzen } from "@/lib/scouting/scout-ki-bekannt";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";
import {
  istKiRuecklageV2Aktiv,
  resolveKiRuecklageFuerTeam,
  type KiRuecklageErgebnis,
} from "@/lib/finance/ki-ruecklage";
import { erwarteterSponsorFuerKaufplanung, istSponsorForecastAktiv } from "@/lib/finance/sponsor-erwartung";
import { berechneVorstandBudgetStand, kaufRahmen, type VorstandBudgetStand, apronMehr } from "@/lib/finance/vorstand-budgetfreigabe";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import {
  applyGmBiasToLaneAppetite,
  computeIdentityLaneAppetite,
} from "@/lib/ai/ai-needs-picks-compare-service";
import {
  buildTeamThemeCompositionRuntimeContext,
  type TeamThemeCompositionRuntimeContext,
} from "@/lib/ai/team-theme-composition-service";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { getSoldPlayerSeasonBan, isPlayerTransferBuyBlocked } from "@/lib/market/transfer-sold-cooldown";
import { risikoKreditRahmen } from "@/lib/ai/ai-loan-decision-service";
import { kaderPlusFuer, kaderMinPlusFuer, kaderMinExtraFuer } from "@/lib/resolve/kader-regel";
import { resolveOpenBuyoutCostForRoster } from "@/lib/market/transfermarkt-sell-proceeds";
import { laufenderVertragswert, vertragsPlanAktiv } from "@/lib/contracts/vertragswert-spielstand";
import {
  applySellPricingPolicyToBreakdown,
  isBigHaircut,
  isSellerDistressed,
} from "@/lib/market/transfermarkt-sell-pricing-policy";

export { buildIdentityAxisWeights, computeThemeFit };

/** Small flat solvency buffer (MW) — the floor of the cash hard blocker; spend above it is emergent. */
const ORGANIC_CASH_BUFFER = 5;

/**
 * Env flag for ANPASSUNG B (cash-scaled opt-trim). optTarget is otherwise cash-blind (weights.ts derives
 * it purely from identity playerOpt + GM depth/elite bias), so a cash-thin club spreads its small budget
 * over too many slots → budget-per-slot collapses → the last slots become Backup/Reserve scraps. When a
 * club can't fund Depth-grade bodies across all its open slots, trim the target by up to 2 slots so the
 * budget-per-slot rises enough to afford Depth — fewer but better bodies. Rich clubs (strain 0) untouched;
 * below-opt is measured against the trimmed target so it does NOT rise. Default OFF.
 */
const FILLQ_B_ENABLED = process.env.OLY_DRAFT_FILLQB === "1";

/**
 * Env flag for the EXPLICIT role-composition planner (see composition-plan.ts deriveCompositionCounts +
 * utility.ts compositionValue term). Default OFF ("0"/unset) — when off, planOrganicDraftForTeam never
 * builds a `composition` input, so OrganicTeamState.composition stays undefined and the draft is
 * bit-identical to before this flag existed (same pattern as IDFIT_ENABLED in utility.ts:38/FILLQ_B_ENABLED
 * above). This is a SOFT utility nudge only — no hard band filter, no slot sequence, no stopUtility change.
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
const COMPOSE_ENABLED = process.env.OLY_DRAFT_COMPOSE !== "0";

/**
 * Env flag for the sponsor-forecast + team-value SALARY CEILING (salary-ceiling.ts computeTeamSalaryCeiling).
 * Default ON ("0" is the only way to disable) — unlike COMPOSE_ENABLED/FILLQ_B_ENABLED above (opt-in,
 * default OFF), this is a REPLACEMENT for the cash-only budgeting's blind spot (sponsor-rich teams
 * under-building because the plan never looked at income/team-value, only cash), so it ships live. Set to
 * "0" to get the exact pre-existing cash-only path (byte-identical: economy.salaryCeiling stays undefined,
 * see draft-builder.ts's "undefined ⇒ no salary gating" contract) for A/B comparison.
 */
// Default AUS: ein sauberer same-seed A/B (Flag AN vs AUS ab identischem S1-Stand) zeigte, dass das
// Limit die Kader SCHRUMPFT (unter Opt 23 vs 18 von 32; A-A 12→8 Spieler) und dadurch die Injuries
// ERHÖHT (+8%, mehr Fatigue), ohne den gedachten Nutzen (Runaway-Gehälter kappen — Max-Gehalt war in
// beiden identisch). Ursache: das "tragbare Gehalt" (Sponsor − Fixkosten) liegt unter dem, was Teams
// cash-finanziert profitabel fahren, also pinnt es sie zu klein. Nur explizit mit "1" aktivierbar,
// bis das Modell überarbeitet ist (nur echte Über-Extender kappen statt Kader-Aufbau zu bremsen).
const SALARY_CEILING_V2_ENABLED = process.env.OLY_SALARY_CEILING_V2 === "1";
/**
 * The cash buffer scales with the club's WAGE BILL ("auch Top-/Aggro-Teams sollen was auf die Seite legen,
 * z.B. 0.25–0.5× Salary"): a club must keep roughly this fraction of its recurring salary as reserve, so a
 * high-wage aggressive club can't spend down to ~0 and then be unable to refill next window. It also feeds
 * the SELL distress factor (cashHealth = cash / buffer): a bigger wage bill raises the buffer, so an
 * over-salaried club reads as more cash-strapped and sheds expensive/high-wage players harder.
 */
const RESERVE_SALARY_FACTOR = 0.35;

/** Sum the team's current roster salaries (same salary source as toOrganicPlayerView). */
/** Spieler nach Kennung (der erste gewinnt, wie bei `find`); im Abschluss je Spielerliste einmal gebaut. */
function spielerNachKennung(players: readonly Player[]): (playerId: string) => Player | undefined {
  if (!merkerAktiv()) return (playerId) => players.find((candidate) => candidate.id === playerId);
  const karte = gemerkt("spieler-nach-kennung", players, () => {
    const neu = new Map<string, Player>();
    for (const player of players) if (!neu.has(player.id)) neu.set(player.id, player);
    return neu;
  });
  return (playerId) => karte.get(playerId);
}

function resolveRosterSalaryTotal(gameState: GameState, teamId: string): number {
  let total = 0;
  const spieler = spielerNachKennung(gameState.players ?? []);
  for (const entry of gameState.rosters ?? []) {
    if (entry.teamId !== teamId) continue;
    const player = spieler(entry.playerId);
    if (player) total += Math.max(0, entry.salary ?? grundGehaltFuer(gameState, player) ?? 0);
  }
  return total;
}

/** Market values of an arbitrary team's current roster (same value source as toOrganicPlayerView). Used
 *  by the MARQUEE league-input builder below to count each team's existing Superstar-tier holdings — a
 *  live gameState lookup, unlike the current-team startingSquad view already built in the caller. */
function resolveRosterMarketValues(gameState: GameState, teamId: string): number[] {
  // Die Superstar-Lizenz fragt je Planrahmen alle Teams: im Abschluss je Stand und Team einmal.
  return gemerktJe("kader-marktwerte", gameState, teamId, () => rechneKaderMarktwerte(gameState, teamId));
}

function rechneKaderMarktwerte(gameState: GameState, teamId: string): number[] {
  const values: number[] = [];
  const spieler = spielerNachKennung(gameState.players ?? []);
  for (const entry of gameState.rosters ?? []) {
    if (entry.teamId !== teamId) continue;
    const player = spieler(entry.playerId);
    if (player) values.push(preisWertFuer(gameState, player));
  }
  return values;
}

/** 0..100 (or 0..10 legacy) management value → 0..1, matching normalizeManagementValue. */
function normId(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0.5;
  const scaled = value <= 10 ? value / 10 : value / 100;
  return Math.min(1, Math.max(0, scaled));
}

export function eigenerSpielerView(gameState: GameState, teamId: string, player: Player): OrganicPlayerView {
  const view = toOrganicPlayerView(player, undefined, undefined, undefined, gameState);
  const vertrag = (gameState.rosters ?? []).find((r) => r.teamId === teamId && r.playerId === player.id)?.salary;
  return typeof vertrag === "number" ? { ...view, salary: Math.max(0, vertrag) } : view;
}

/**
 * Build the utility player view from a domain Player (quality from stats; marketValue = price only).
 * `purchasePrice` (the roster entry's cost basis) is threaded only for SELL views — it feeds the
 * profit-flip term in sellUtility. Buy/draft views omit it (undefined ⇒ no profit signal).
 * `openBuyoutCost` (the remaining open buyout/release clause the club owes on a sale) is likewise SELL-only:
 * it converts marketValue into the NET proceeds the club actually banks (netSaleProceeds = marketValue −
 * openBuyoutCost), the same net figure resolveTransfermarktSellProceeds credits to cash at execution time.
 * Omitted / ≤ 0 ⇒ no clause ⇒ netSaleProceeds stays undefined (net == marketValue), so buy/draft views and
 * clause-free players are bit-identical to before.
 */
export function toOrganicPlayerView(
  player: Player,
  themeFit?: number,
  purchasePrice?: number | null,
  openBuyoutCost?: number | null,
  gameState?: ({ playerPotential?: PlayerPotentialRecord[] } & Partial<Pick<GameState, "players" | "season" | "seasonState" | "rosters">>) | null,
  /** KI-Nebel (21.11.): Wissensstand des kaufenden Teams. Nur fuer Kauf-/Draft-Kandidaten gesetzt; ohne (oder null) gelten die wahren Werte. */
  kiSicht?: KiSichtKontext | null,
): OrganicPlayerView {
  // MARKTWERT-MODELL (M9): der Preis der KI ist im neuen Modell der Marktwert (ohne Spielstand oder Stempel der alte Wert).
  const marketValue = preisWertFuer(gameState as never, player);
  const buyoutCost =
    typeof openBuyoutCost === "number" && Number.isFinite(openBuyoutCost) ? Math.max(0, openBuyoutCost) : 0;
  const wahresPotenzial = gameState ? resolvePlayerPotentialScoreFromGameState({ gameState, playerId: player.id }) : null;
  const sicht = kiSicht ? kiSichtAufSpieler(kiSicht, player, wahresPotenzial) : null;
  return {
    playerId: player.id,
    pow: sicht?.achsen?.pow ?? player.coreStats?.pow ?? 0,
    spe: sicht?.achsen?.spe ?? player.coreStats?.spe ?? 0,
    men: sicht?.achsen?.men ?? player.coreStats?.men ?? 0,
    soc: sicht?.achsen?.soc ?? player.coreStats?.soc ?? 0,
    disciplineRatings: sicht ? sicht.disciplineRatings : (player.disciplineRatings ?? {}),
    marketValue,
    salary: Math.max(0, grundGehaltFuer(gameState as Parameters<typeof grundGehaltFuer>[0], player) ?? player.displaySalary ?? 0),
    purchasePrice:
      typeof purchasePrice === "number" && Number.isFinite(purchasePrice) ? Math.max(0, purchasePrice) : undefined,
    // Only a real clause (> 0) sets netSaleProceeds — otherwise leave it undefined so sellUtility keeps
    // using marketValue unchanged (net == marketValue when nothing is owed). Net may be negative when the
    // clause exceeds the price; sellUtility clamps that to 0.
    netSaleProceeds: buyoutCost > 0 ? marketValue - buyoutCost : undefined,
    // Eine Quelle: Potenzial aus dem Record (hiddenPotentialScore), nicht aus dem
    // Import-Altfeld player.potential — das wich am Live-Spielstand ligaweit vom
    // Modell ab (Median +16,1) und haette den wAsset-Term der Buy-Utility mit einer
    // anderen Zahl gefuettert, als Training/Anzeige fuehren. Ohne gameState (bzw.
    // ohne Record) bleibt das Signal null = unbekannt.
    potential: sicht ? sicht.potential : wahresPotenzial,
    themeFit,
  };
}

/** gameState disciplines → the minimal {id, category} the engine needs. */
export function resolveOrganicDisciplines(gameState: GameState): OrganicDiscipline[] {
  return (gameState.disciplines ?? []).map((d) => ({ id: d.id, category: d.category }));
}

function resolveGmBias(gameState: GameState, teamId: string): OrganicGmBiasInput {
  const bias = getTeamGeneralManager(gameState, teamId)?.profile?.bias;
  if (!bias) return {};
  return {
    starPriority: bias.starPriority,
    valuePriority: bias.valuePriority,
    cashPriority: bias.cashPriority,
    riskTolerance: bias.riskTolerance,
    rosterDepthPreference: bias.rosterDepthPreference,
    eliteSmallRosterPreference: bias.eliteSmallRosterPreference,
    loyaltyBias: bias.loyaltyBias,
    wageSensitivity: bias.wageSensitivity,
    sellForProfitAggression: bias.sellForProfitAggression,
    shortContractPreference: bias.shortContractPreference,
    longContractPreference: bias.longContractPreference,
  };
}

/** Identity → the minimal management-scale inputs the weight/contract-length derivations read. */
function buildOrganicIdentityInput(identity: TeamIdentity | null | undefined, kaderPlus = 0, kaderMinExtra = 0): OrganicIdentityInput {
  return {
    ...(kaderPlus > 0 ? { kaderPlus } : {}),
    ...(kaderMinExtra > 0 ? { kaderMinExtra } : {}),
    ambition: identity?.ambition ?? 50,
    finances: identity?.finances ?? 55,
    boardConfidence: identity?.boardConfidence ?? 50,
    harmony: identity?.harmony ?? 50,
    playerOpt: identity?.playerOpt ?? 10,
  };
}

export type OrganicDraftPlanInput = {
  /** KI_KLUB_WISSEN: der Marktwert, mit dem der Klub jeden Kandidaten rechnet (seine Schaetzung). Ohne: der echte Wert. */
  marktwertSicht?: (player: Player) => number;
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null | undefined;
  /** Players already on the roster (their disciplines count toward coverage). */
  startingSquad: Player[];
  /** Available free agents to choose from. */
  candidates: Player[];
  /** Conservative forecast planning inputs (refined in P3). */
  forecast?: {
    expectedPrize?: number;
    sponsorIncome?: number;
    facilityNet?: number;
    netTransfer?: number;
  };
  /** Optional per-(save, team) seed for the reproducible buy-utility jitter (see draft-builder.ts). */
  draftSeed?: string | null;
  /**
   * Markt-Modus (Stempel `kiLoreMarkt`, 20.12.): Merkliste, Kaeufer-Gebot und Chefscout rechnen ohne Draft-Saat (kein Jitter) und bekommen
   * den Story-Zusatz der Team-Geschichte trotzdem.
   */
  marktModus?: boolean;
  /**
   * MERKLISTE: nur Kandidaten, die das Team zahlen kann (Marktwert hoechstens Kasse und freier Abloese-Topf), werden bewertet. Fuer alle anderen entfallen
   * Scouting-Sicht und Team-Passung (der teuerste Teil); Preis und Gehalt bleiben, weil Preisklassen und Marquee-Preis den ganzen Markt lesen.
   * Nur setzen, wenn der Aufrufer die uebrigen Kandidaten nie mit `buyUtility` bewertet.
   */
  nurBezahlbareBewerten?: boolean;
  /**
   * Liga-Draft im Einzelschritt (lib/draft/liga-draft-ki.ts): die Superstar-Lizenz wird EINMAL zu Draft-Beginn
   * vergeben und dann festgehalten. Sonst würde sie mit jedem Pick neu ausgewürfelt (die Lizenzrechnung liest Kasse und
   * Kader ALLER Teams), und ein Team könnte seine Lizenz mitten im Draft verlieren. `undefined` = wie bisher rechnen.
   */
  superstarLizenz?: boolean;
  /**
   * KADERPLAN (s. `istKaderplanAktiv`): Preise des Pools zu DRAFT-BEGINN (aufsteigend, s. `kaderplanPlatzPreise`),
   * damit Block und Einzelschritt mit demselben Platzpreis planen. Fehlt sie, gilt der aktuelle Pool.
   */
  platzPreise?: number[];
  /** KADERPLAN: Teams, die im Einzelschritt-Draft noch reihum picken (s. `economy.platzWettbewerb`). */
  platzWettbewerb?: number;
};

/**
 * KADERPLAN: Platzpreis-Liste aus einem Pool (Marktwert > 0, aufsteigend). Aufrufer reichen den Pool zu Beginn des
 * Drafts bzw. des Kauffensters herein, nicht den Restpool.
 */
export function kaderplanPlatzPreise(pool: readonly Player[], gameState?: GameState | null): number[] {
  return pool
    .map((player) => preisWertFuer(gameState as never, player))
    .filter((wert) => wert > 0)
    .sort((left, right) => left - right);
}

export type OrganicDraftPlanResult = {
  decisions: OrganicBuyDecision[];
  finalCash: number;
  finalSalaryTotal: number;
  finalRosterSize: number;
  stoppedBelowMin: boolean;
  optTarget: number;
  /**
   * Debug/diagnostics snapshot of the SALCEIL computation actually applied this call (undefined when
   * OLY_SALARY_CEILING_V2="0") — see salary-ceiling.ts computeTeamSalaryCeiling. Exposed so callers (e.g.
   * scripts/long-run-sandbox-s1-s6.ts's per-team economy rows) can print salaryCeiling vs actual salary
   * without recomputing it.
   */
  salaryCeilingDebug?: ReturnType<typeof computeTeamSalaryCeiling>;
  /** Finanzkonzept V2 Stufe 1: die Finanzwert-Ruecklage dieses Aufrufs (undefined bei `OLY_KI_RUECKLAGE_V2=0`). */
  ruecklageDebug?: KiRuecklageErgebnis;
  /** Finanzkonzept V2 Stufe 3: Vorstand-Freigabe dieses Aufrufs und das gesperrte Geld (C). */
  vorstandDebug?: VorstandBudgetStand;
  /** Finanzkonzept V2 Stufe 2: der in den Forecast eingespeiste erwartete Sponsor (C). */
  sponsorForecast?: number;
  /** KADERPLAN: Grund der Kadergroesse (nur mit Kaderplan, s. `istKaderplanAktiv`), mit der GM-Entscheidung zum Opt. */
  kaderplan?: KaderplanProtokoll & { optEntscheidung?: KaderplanOptEntscheidung };
};

/**
 * Team-level scalar context shared by the draft (buy) planner and the in-season sell planner: the
 * derived utility weights, identity axis weights, discipline catalog, theme runtime context, and the
 * team economy scalars (cash / cash buffer / board risk / roster max). Squad-specific inputs
 * (starting squad views, salary total, candidate views) are built per planner from their own player
 * lists; only this identity/economy assembly is common, so it is factored out here rather than
 * duplicated between the two planners.
 */
type OrganicPlanContext = {
  weights: OrganicUtilityWeights;
  identityAxisWeights: Record<CoreAxis, number>;
  disciplines: OrganicDiscipline[];
  themeRuntimeContext: TeamThemeCompositionRuntimeContext;
  cash: number;
  /** Small flat solvency buffer (the only cash hard blocker). */
  cashBuffer: number;
  boardRisk: number;
  rosterMax: number;
};

function buildOrganicPlanContext(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null | undefined;
  /** Optional per-(save, team) seed for the reproducible strategy-weight jitter (see weights.ts). */
  draftSeed?: string | null;
}): OrganicPlanContext {
  const identityInput = buildOrganicIdentityInput(input.identity, kaderPlusFuer(input.gameState), kaderMinExtraFuer(input.gameState));
  // Per-save/season strategy variance: same team identity + GM handwriting, but a slightly different
  // "budget feel" across saves/seasons (see STRATEGY_WEIGHT_JITTER/STRATEGY_OPT_JITTER in weights.ts).
  const variationSeed = input.draftSeed ? `${input.draftSeed}:${input.gameState.season.id}` : null;
  const weights = deriveUtilityWeights(
    identityInput,
    resolveGmBias(input.gameState, input.team.teamId),
    variationSeed,
  );
  // Chris 22.11.: Kaderziel ist das Team-OPT der Identitaet (nur der GM-Nudge in weights.ts schiebt es nach oben). Keine Rotations-
  // Anhebung auf Spitzenbedarf + 1 mehr; Saison 1 (Draft) und Fenster rechnen dieselbe Zahl.
  // KI_GELD_NUTZEN: KI-Klubs planen auf 16; ob die Plaetze wirklich gefuellt werden, entscheiden Kasse, Toepfe und Gehalt (Kaderplan).
  weights.optTarget = kiGeldKaderZiel(input.gameState, input.team.teamId, weights.optTarget, rosterMaxFuer(kaderPlusFuer(input.gameState)));
  return {
    weights,
    identityAxisWeights: buildIdentityAxisWeights(input.identity),
    disciplines: resolveOrganicDisciplines(input.gameState),
    // Build the team's theme runtime context ONCE (cached rosterShare/themedPoolCount), then reuse it
    // for every candidate's themeFit lookup — never recomputed per player.
    themeRuntimeContext: buildTeamThemeCompositionRuntimeContext(input.gameState, input.team),
    cash: input.team.cash ?? 0,
    // Solvency buffer = max(flat floor, 0.35× wage bill). The salary-scaled part makes even aggressive
    // clubs keep a reserve proportional to what they must pay each season, instead of spending to ~0 and
    // stranding themselves below min next window; it also sharpens the sell distress factor for
    // over-salaried clubs. How much a club keeps ABOVE the buffer stays emergent (wPatience).
    cashBuffer: Math.max(
      ORGANIC_CASH_BUFFER,
      RESERVE_SALARY_FACTOR * resolveRosterSalaryTotal(input.gameState, input.team.teamId),
    ),
    boardRisk: 1 - normId(input.identity?.boardConfidence),
    rosterMax: Math.min(rosterMaxFuer(kaderPlusFuer(input.gameState)), (input.team.rosterLimit ?? ROSTER_MAX) + kaderPlusFuer(input.gameState)),
  };
}

/**
 * Der eingefrorene Planrahmen eines Teams: alles, was `buildOrganicSquadPlan` als Eingabe bekommt (Kandidaten als
 * Sichten, Startkader, Gewichte, Ökonomie, Komposition), plus die Diagnosewerte. `planOrganicDraftForTeam` baut ihn und
 * lässt die Schleife darauf laufen; der Liga-Draft im Einzelschritt (lib/draft/liga-draft-ki.ts) baut ihn je Pick neu
 * und macht nur EINEN Schritt (`organicBuyStep`). Eine Quelle für beide Wege.
 */
/** KADERPLAN: Ziel-Kader aus Identitaet (Blatt + GM-Tiefe) und die bewusste GM-Senkung (s. gmKaderOptAnpassung). */
export type KaderplanOptEntscheidung = { identitaetsOpt: number; optTarget: number; gmDelta: number; grund: string | null };

export type OrganicDraftFrame = {
  optEntscheidung?: KaderplanOptEntscheidung;
  planInput: OrganicSquadPlanInput;
  optTarget: number;
  /** Die Ruecklage, mit der geplant wird (in Saison 1 halbiert, s. unten). */
  ruecklage: number;
  /** Superstar-Lizenz dieses Aufrufs (`null`, wenn die Komposition aus ist). */
  superstarLizenz: boolean | null;
  salaryCeilingDebug?: ReturnType<typeof computeTeamSalaryCeiling>;
  ruecklageDebug?: KiRuecklageErgebnis;
  vorstandDebug: VorstandBudgetStand;
  sponsorForecast?: number;
};

/**
 * SAISON 1: DRAFT-RUECKLAGE UND GEHALTSPUFFER HALB (Chris, 18.11., zwei Entscheidungen: Finanzkonzept V2 „Draft-
 * Ruecklage halb“ und Draft-Mockup Frage 9 „auch den Gehaltspuffer halbieren“). Die Ruecklage ist
 * max(q × Budget, 0,35 × Zielgehalt) — der zweite Term IST der Gehaltspuffer. Der Faktor wirkt auf das Maximum, also auf
 * beide Terme zugleich: welcher auch bindet, er zählt in Saison 1 nur halb. Ab Saison 2 voll.
 */
export const SAISON_EINS_RUECKLAGE_FAKTOR = 0.5;

/**
 * TIEFEN-AUFSTOCKUNG im Fenster (Stempel `verkaufSchwellen`, s. `buildOrganicDraftFrame`): Belastungsziel = Spieler je Spieltag / Kader,
 * ueber dem der GM bei Geld einen weiteren Platz plant (bei 8 Spielern je Spieltag: 13 Koerper), und wie weit er ueber den
 * Identitaets-Opt gehen darf. Gegenstueck zur Senkung um hoechstens `GM_OPT_SENKUNG_MAX`.
 */
export const TIEFE_EINSATZ_ZIEL = 0.62;
export const TIEFE_AUFSTOCKUNG_MAX = 2;

/**
 * Tiefen-Aufstockung, rein: hebt `opt` um je einen Platz, solange die Einsatzquote (Spieler je Spieltag / Kader) ueber dem
 * Belastungsziel des Teams liegt und der Rahmen den naechsten Platz zum Platzpreis mit Luft traegt (`traegt`), hoechstens
 * `TIEFE_AUFSTOCKUNG_MAX` ueber den Identitaets-Opt und nie ueber `rosterMax`. Belastungsziel = `TIEFE_EINSATZ_ZIEL`, ein Tiefen-GM
 * (rosterDepthPreference) senkt es bis 0,05, ein Elite-GM (eliteSmallRosterPreference) hebt es bis 0,05.
 */
export function planeTiefenAufstockung(input: {
  opt: number;
  identitaetsOpt: number;
  rosterMax: number;
  spieltagsBedarf: number;
  bias: { rosterDepthPreference?: number; eliteSmallRosterPreference?: number } | null;
  traegt: (opt: number) => boolean;
}): { opt: number; belastungsZiel: number; einsatzVorher: number } {
  const neigung = (wert: number | undefined) =>
    typeof wert === "number" && Number.isFinite(wert) ? Math.min(1, Math.max(0, (wert - 1) / 9)) - 0.5 : 0;
  const belastungsZiel =
    TIEFE_EINSATZ_ZIEL - 0.1 * neigung(input.bias?.rosterDepthPreference) + 0.1 * neigung(input.bias?.eliteSmallRosterPreference);
  const obergrenze = Math.min(input.rosterMax, input.identitaetsOpt + TIEFE_AUFSTOCKUNG_MAX);
  let opt = input.opt;
  while (opt < obergrenze && input.spieltagsBedarf / opt > belastungsZiel && input.traegt(opt + 1)) opt += 1;
  return { opt, belastungsZiel, einsatzVorher: input.spieltagsBedarf / Math.max(1, input.opt) };
}

/** Laufzeit (Saisons), mit der der Planer das Handgeld eines Kandidaten schaetzt (die Staffel haengt am Gehalt, die Laufzeit ist nur der Verteiler auf die Apron-Basis). */
const KAUF_HALTBAR_LAUFZEIT_SCHAETZUNG = 3;

export function istSaisonEins(gameState: Pick<GameState, "season">): boolean {
  return /(\d+)\s*$/.exec(gameState.season?.id ?? "")?.[1] === "1";
}

/**
 * KADERPLAN (docs/design/ki-pick-analyse-18-11.md): im Saison-1-Setup-Draft Standard AN (`OLY_KI_KADERPLAN=0` schaltet ab).
 *
 * Ab Saison 2 im gemeinsamen Transferfenster ebenfalls AN (`docs/design/fenster-auf-opt-18-11.md`, Schalter `istFensterAufOpt`,
 * `OLY_FENSTER_AUF_OPT=0` stellt „nur Saison 1" her). Die fruehere Begrenzung auf Saison 1 (Review S3: die Gehaltsseite der
 * Plaetze bis Opt war im Gehaltstopf nicht reserviert) ist aufgehoben: `kaderplanRahmen` reserviert seit dem 18.11. Ablose UND
 * Gehalt der Plaetze bis Opt gegen die Kaderpflicht-Grenze (`kaufRahmen().grenzeFuer`) bzw. die Toepfe.
 * Ab Saison 2 kauft die KI nur im Fenster; jeder Aufruf des Planers ab Saison 2 ist ein Fenster-Kauf (Kaufrunde, Nachrunde,
 * Kreditprobe, „KI picken").
 */
export function istKaderplanAktiv(gameState: Pick<GameState, "season">): boolean {
  if (!istKaderplanSchalterAn()) return false;
  return istSaisonEins(gameState) || istFensterAufOpt();
}

/** Die Preisauskunft vor dem Kauf: der genaue Preis eines Kandidaten, wie ihn der Verkäufer nennt. */
function preisAuskunftFuer(gameState: GameState, kandidaten: readonly Player[]): (playerId: string) => number {
  let nachId: Map<string, Player> | null = null;
  return (playerId) => {
    nachId ??= new Map(kandidaten.map((player) => [player.id, player]));
    const spieler = nachId.get(playerId);
    return spieler ? preisWertFuer(gameState as never, spieler) : 0;
  };
}

/** Assemble utility inputs from gameState and run the greedy organic plan for one team. */
export function planOrganicDraftForTeam(input: OrganicDraftPlanInput): OrganicDraftPlanResult {
  const frame = buildOrganicDraftFrame(input);
  const result = buildOrganicSquadPlan(frame.planInput);
  return {
    decisions: result.decisions,
    finalCash: result.finalCash,
    finalSalaryTotal: result.finalSalaryTotal,
    finalRosterSize: result.finalSquad.length,
    stoppedBelowMin: result.stoppedBelowMin,
    optTarget: frame.optTarget,
    salaryCeilingDebug: frame.salaryCeilingDebug,
    ruecklageDebug: frame.ruecklageDebug,
    vorstandDebug: frame.vorstandDebug,
    sponsorForecast: frame.sponsorForecast,
    kaderplan: result.kaderplan ? { ...result.kaderplan, optEntscheidung: frame.optEntscheidung } : undefined,
  };
}

/**
 * STARTDRAFT MIT PLAN (K6): die Mittelfeld-Linie je Disziplin aus den Kadern, die die Liga-Gegner JETZT haben. Fremde Werte so, wie der Klub sie
 * sieht (KI-Nebel), Picks sind am Brett öffentlich. Ohne Liga-Einteilung zählen alle anderen Klubs.
 */
function baueLigaFeld(gameState: GameState, teamId: string, kiSicht: KiSichtKontext | null): { mitte: Record<string, number>; disziplinen: LageDisziplin[] } {
  const disziplinen: LageDisziplin[] = gameState.disciplines.map((d) => ({ id: d.id, category: d.category, plaetze: d.playerCount ?? 4 }));
  const liga = getLeagueOf(gameState, teamId);
  const spieler = spielerNachKennung(gameState.players ?? []);
  const kaderJeGegner = new Map<string, Array<Partial<Record<string, number>>>>();
  for (const team of gameState.teams) {
    if (team.teamId !== teamId && getLeagueOf(gameState, team.teamId) === liga) kaderJeGegner.set(team.teamId, []);
  }
  for (const eintrag of gameState.rosters ?? []) {
    const kader = kaderJeGegner.get(eintrag.teamId);
    const player = kader ? spieler(eintrag.playerId) : undefined;
    if (kader && player) kader.push(toOrganicPlayerView(player, undefined, undefined, undefined, gameState, kiSicht).disciplineRatings);
  }
  return { mitte: ligaMittelfeld([...kaderJeGegner.values()], disziplinen), disziplinen };
}

/**
 * Weniger Plätze plant der KI-Startdraft nie: Ein Spieltag bindet in zwei Disziplinen bis zu 6 + 6 = 12 Spieler (jeder nur einmal),
 * dazu Luft für zwei Ausfälle (Koordinator, 27.12.). Die freien Plätze füllt der Klub später in den Transferfenstern.
 */
export const KI_DRAFT_KADER_UNTERGRENZE = 14;

/**
 * Kaderziel nach Startkasse (Teil 3 der Regel). `false` = wieder überall 16 (Chris 22.12.), der Rest des Plans bleibt. Wirkt nur im Startdraft,
 * laufende Spiele berührt die Umstellung nicht.
 */
export const KI_DRAFT_KADER_NACH_KASSE: boolean = true;

/** STARTDRAFT MIT PLAN (K6): so viele Spieler trägt die Startkasse zum Zielpreis eines Stammspielers („depth“-Stufe des ganzen Marktes), nie unter der Untergrenze. */
export function draftKaderTragbar(startKasse: number, gameState: GameState, rosterMin: number): number {
  const boden = Math.max(KI_DRAFT_KADER_UNTERGRENZE, rosterMin + 1);
  const stammPreis = buildLeagueMarketBrackets(gameState.players.map((player) => preisWertFuer(gameState, player))).depth.targetMw;
  return stammPreis > 0 ? Math.max(boden, Math.floor(Math.max(0, startKasse) / stammPreis)) : boden;
}

/** Baut den Planrahmen (Eingabe der Greedy-Schleife) aus dem Spielstand, ohne zu planen. */
export function buildOrganicDraftFrame(input: OrganicDraftPlanInput): OrganicDraftFrame {
  const rosterMinSaison = rosterMinFuer(kaderMinPlusFuer(input.gameState));
  const rosterMaxSaison = rosterMaxFuer(kaderPlusFuer(input.gameState));
  const ctx = buildOrganicPlanContext({
    gameState: input.gameState,
    team: input.team,
    identity: input.identity,
    draftSeed: input.draftSeed ?? null,
  });
  // Eigene Spieler stehen mit ihrem Vertragsgehalt im Plan, nicht mit einer Schätzung.
  const startingSquad = input.startingSquad.map((player) => eigenerSpielerView(input.gameState, input.team.teamId, player));
  // KI-Nebel (21.11.): Kandidaten bewertet die KI nach ihrem Wissensstand (Scouting), eigene Spieler exakt.
  const kiSicht = baueKiSichtKontext(input.gameState, input.team.teamId);
  // DRAFT-GESCHICHTE (18.12., Stempel kiDraftStory): weiche Gern-/Meiden-Hinweise aus Eigenschaften, Groesse, Bildbeschreibung
  // und Fuellern, nur im Draft (Saat gesetzt). Aus = themeFit wie bisher, bit-gleich.
  const story = storyAktiv(input.gameState, input.draftSeed, input.marktModus) ? { kontext: baueStoryKontext(input.gameState, input.team.teamId), optik: ladeSpielerOptik() } : null;
  // TEAM_KERN (23.12., Stempel `teamKern`): wie die Geschichte nur im Draft; Kern-Zuschlag nach Kaderplatz, die drei teuersten fragen danach.
  const mitKern = story != null && teamKernAktivFuer(input.gameState);
  const kernBild = mitKern && teamKernVon(input.team.teamId)?.bild ? ladeKernBild() : null;
  const themeFitMitStory = (player: Player): number | undefined => {
    const basis = computeThemeFit(input.gameState, input.team, player, ctx.themeRuntimeContext);
    if (!story) return basis;
    const zusatz = storyDelta(story.kontext, player, story.optik);
    const wert = zusatz === 0 ? basis : Math.min(6, Math.max(-4, (basis ?? 0) + zusatz));
    return mitKern ? kernDeckel(input.team.teamId, player, wert, kernBild) : wert;
  };
  // SELBSTANGEBOT (Stempel `vertragsloseAngebot`, Chris 20.12.): wer sich gerade selbst anbietet, verlangt weniger. Alle KI-Klubs rechnen im Plan (und damit auf der
  // Merkliste und im Vormerklauf) mit seinem gesenkten Gehalt, wie die Auslandsklubs. Weiches Gewicht, kein Deckel; ohne aktive Regel leer und alles bit-gleich.
  const selbstAbschlag = selbstAngebotAuslandFuer(input.gameState);
  // KAUF HALTBAR (Stempel `kaufHaltbar`): das Handgeld gehoert zum Paket aus Abloese, Handgeld und Gehalt. Im Startdraft gelten Festkonditionen ohne Handgeld.
  const ligaDraftStatus = input.gameState.seasonState?.ligaDraft?.status;
  const handgeldHinweis = kaufHaltbarAktivFuer(input.gameState) && !(ligaDraftStatus != null && ligaDraftStatus !== "fertig");
  // KI_KLUB_WISSEN (Teil C): Draft, Kaufplan und Merkliste rechnen mit dem Marktwert, den der Klub schätzt, nicht mit dem echten.
  const klubWissen = input.marktwertSicht ? null : klubWissenFuer(input.gameState, input.team.teamId);
  const marktwertSicht = input.marktwertSicht ?? (klubWissen ? (player: Player) => klubWissen.spieler(player).marktwert : undefined);
  // KI_SCOUT_ZIEL (23.12.): im Startdraft zaehlt ein gescouteter Spieler etwas mehr, beim vorsichtigen Manager mehr als beim risikofreudigen.
  const imStartdraft = input.draftSeed != null && !input.marktModus && ligaDraftStatus != null && ligaDraftStatus !== "fertig";
  const wissen = imStartdraft && kiSicht?.kraft && kiScoutZielAktivFuer(input.gameState) ? kiSicht.sicherheitJeSpieler : null;
  const risiko = wissen ? resolveGmBias(input.gameState, input.team.teamId).riskTolerance : undefined;
  const bekanntNutzen = wissen ? (playerId: string) => kiBekanntNutzen(wissen.get(playerId) ?? 0, risiko) : null;
  // Stufe 3 (hart): der Vorstand gibt nur `nochFrei` zum Ausgeben (Ablosen + Jahresgehaelter) frei; das Geld bleibt auf dem Konto.
  const vorstand = berechneVorstandBudgetStand(input.gameState, input.team.teamId);
  const feeCap = vorstand.gedeckelt ? vorstand.investition.freiAbloese ?? vorstand.investition.frei : undefined;
  // DRAFT_ALTER (28.12., Stempel `kiDraftAlter`): im Startdraft zaehlt, wie viele gute Jahre ein Spieler noch hat; gewichtet nach Klub-Charakter.
  const alterGewicht =
    imStartdraft && kiDraftAlterAktivFuer(input.gameState)
      ? draftAlterGewicht({ ambition: input.identity?.ambition, ...resolveGmBias(input.gameState, input.team.teamId) })
      : null;
  const bezahlbarBis = input.nurBezahlbareBewerten ? Math.min(ctx.cash, feeCap ?? Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
  const candidates = input.candidates
    .map((player) => {
      // Zu teuer (s. `nurBezahlbareBewerten`): dieselbe Sicht-Form, aber ohne Scouting-Sicht und Team-Passung.
      const teuer = input.nurBezahlbareBewerten === true && (marktwertSicht ? marktwertSicht(player) : preisWertFuer(input.gameState, player)) > bezahlbarBis;
      const view = toOrganicPlayerView(
        player,
        teuer ? undefined : themeFitMitStory(player),
        undefined,
        undefined,
        input.gameState,
        teuer ? null : kiSicht,
      );
      const abschlag = selbstAbschlag?.get(player.id);
      const geschaetzt = marktwertSicht ? { ...view, marketValue: marktwertSicht(player), ...(klubWissen ? { reservePreis: view.marketValue } : {}) } : view;
      const mitAbschlag = abschlag != null && abschlag < 1 ? { ...geschaetzt, salary: geschaetzt.salary * abschlag } : geschaetzt;
      const bekannt = bekanntNutzen ? { ...mitAbschlag, bekanntBonus: bekanntNutzen(player.id) } : mitAbschlag;
      const mitBekannt = mitKern && !teuer
        ? { ...bekannt, kernPlus: kernPlus(input.team.teamId, player, view.themeFit, kernBild), signaturWert: signaturWert(input.team.teamId, player, kernBild) }
        : bekannt;
      const echtesAlter = alterGewicht == null || teuer ? null : alterVonSpieler(input.gameState, player.id);
      // VOLK (Stempel `volkAlterung`): ab 28 zaehlt, wie alt er fuer sein Volk ist (ein 33-jaehriger Elf kauft sich wie ein 31-Jaehriger).
      const alter = echtesAlter != null && echtesAlter >= 28 ? echtesAlter - volkWerteFuer(input.gameState, player.id).start : echtesAlter;
      const mitAlter =
        alter == null || alterGewicht == null ? mitBekannt : { ...mitBekannt, ...draftAlterWerte(alter, mitBekannt.potential, computePlayerQuality(mitBekannt, ctx.identityAxisWeights), alterGewicht) };
      if (!handgeldHinweis) return mitAlter;
      const handgeld = handgeldFuerKauf(input.gameState, player, { jahresgehalt: mitAbschlag.salary, laufzeit: KAUF_HALTBAR_LAUFZEIT_SCHAETZUNG })?.betrag ?? 0;
      return handgeld > 0 ? { ...mitAlter, handgeld } : mitAlter;
    })
    .filter((view) => view.marketValue > 0);
  const salaryTotal = startingSquad.reduce((sum, view) => sum + view.salary, 0);
  // STARTDRAFT MIT PLAN (K6): nur im laufenden Startdraft, nie für die Merkliste (`marktModus`).
  // KI_STUFEN: „Leichenschmaus“ draftet ohne Blick auf die eigenen Schwächen, „Fegefeuer“ mit weniger Zufall.
  const stufenProfil = imStartdraft ? kiStufenProfilFuer(input.gameState, input.team.teamId) : null;
  const draftPlan = imStartdraft && kiDraftPlanAktivFuer(input.gameState) && (stufenProfil?.draftMitPlan ?? true);
  const ligaFeld = draftPlan ? baueLigaFeld(input.gameState, input.team.teamId, kiSicht) : null;

  // KADERBANK (Stempel `kiDraftBank`): nur im laufenden Startdraft; wie streng, sagen KI-Stufe und Risikofreude des Sportchefs.
  const kaderBank =
    imStartdraft && kiDraftBankFuer(input.gameState) === "neu"
      ? draftKaderBank({
          stufe: kiStufeFuer(input.gameState, input.team.teamId),
          risiko: resolveGmBias(input.gameState, input.team.teamId).riskTolerance,
          stammPreis: () => buildLeagueMarketBrackets(input.gameState.players.map((player) => preisWertFuer(input.gameState, player))).depth.targetMw,
        })
      : undefined;

  // FINANZKONZEPT V2 (Stufe 1 bis 3), alles per Env einzeln abschaltbar fuer den A/B-Vergleich.
  //  Stufe 1: Ruecklage nach Finanzwert (Budget = Kasse + Kaderwert, Zielgehalt statt Gehalt des leeren Kaders).
  //  Stufe 3: der Vorstand sperrt vom Geld UEBER der Ruecklage den Anteil (1 - Freigabe); das Team plant mit
  //           der Kasse abzueglich der Sperre, der Rest-Betrag wird am Ende wieder aufgeschlagen.
  let ruecklageDebug: KiRuecklageErgebnis | undefined;
  if (istKiRuecklageV2Aktiv()) {
    ruecklageDebug = resolveKiRuecklageFuerTeam(input.gameState, input.team.teamId, {
      cash: ctx.cash,
      rosterSalaryTotal: resolveRosterSalaryTotal(input.gameState, input.team.teamId),
      rosterMarketValue: startingSquad.reduce((sum, view) => sum + view.marketValue, 0),
      finances: input.identity?.finances,
    });
  }
  // Chris 18.11. (Zwei-Budget-Entscheid): in Saison 1 ist die Draft-Ruecklage um 50 % geringer, ab Saison 2 gilt sie voll.
  const ruecklageRoh = (ruecklageDebug?.ruecklage ?? 0) * (istSaisonEins(input.gameState) ? SAISON_EINS_RUECKLAGE_FAKTOR : 1);
  // Ab Saison 2 steckt die Ruecklage schon im Transfertopf des Vorstands (Kasse - Ruecklage - Gehaltspuffer); die KI haelt sie nicht
  // ein zweites Mal als eigenen Puffer (Messung 18.11.: doppelt gezaehlt kostete -6 % Kaderstaerke).
  // KI_GELD_NUTZEN: die Ruecklage richtet sich nach dem GM-Charakter; steckt sie schon im Transfertopf (gedeckelt), nicht noch einmal als Puffer.
  const gmRuecklage = kiGeldRuecklage(input.gameState, input.team.teamId);
  const ruecklage = vorstand.gedeckelt ? 0 : gmRuecklage ?? ruecklageRoh;
  const kaufRahmenFuerPlan = kaufRahmen(input.gameState, input.team.teamId);
  const salaryCap = vorstand.gedeckelt ? vorstand.gehalt.frei : undefined;
  const planCash = ctx.cash;
  // Budget-Gespraech (23.11.): kein eigener Saison-1-Puffer mehr (`spielraumS1`). Steht die Quote ab Saison 1 im Topf, gibt der Topf
  // frei, was ausgegeben werden darf; der Rest ist gesperrt. Eine Vorausschau auf die naechste Quote braucht niemand.
  // KI_GELD_NUTZEN: ohne den gehaltsabhaengigen Puffer (0,35 x Gehaltssumme), der beim Draft die Kasse liegen liess; die GM-Ruecklage reicht.
  const planCashBuffer = gmRuecklage != null ? Math.max(ORGANIC_CASH_BUFFER, ruecklage) : Math.max(ctx.cashBuffer, ruecklage);
  const sponsorForecast =
    istSponsorForecastAktiv() && input.forecast?.sponsorIncome === undefined
      ? erwarteterSponsorFuerKaufplanung(input.gameState, input.team.teamId)
      : undefined;

  // ANPASSUNG B: cash-scaled opt-trim. If the club can't fund Depth-grade bodies across every open slot,
  // trim optTarget by up to 2 (never below ROSTER_MIN) so per-slot budget rises and Depth becomes
  // affordable — fewer, better bodies instead of a Reserve tail. Rich clubs get strain 0 (untouched).
  let planWeights = ctx.weights;
  const kaderplan = istKaderplanAktiv(input.gameState);
  const kaufHaltbarPlan = kaderplan && kaufHaltbarAktivFuer(input.gameState);
  if (FILLQ_B_ENABLED) {
    const slotsToFill = Math.max(1, ctx.weights.optTarget - startingSquad.length);
    const budgetPerSlot = (planCash - ORGANIC_CASH_BUFFER) / slotsToFill;
    const strain = Math.min(1, Math.max(0, 1 - budgetPerSlot / DEPTH_REF_COST));
    // Review K5: mit Kaderplan nie unter Minimum + 1 (Chris: „es wird nie nur bis zum Minimum gepickt"); ohne wie bisher.
    const untergrenze = kaderplan ? Math.min(ctx.weights.optTarget, rosterMinSaison + 1) : rosterMinSaison;
    const trimmedOpt = Math.max(untergrenze, ctx.weights.optTarget - Math.round(2 * strain));
    if (trimmedOpt !== ctx.weights.optTarget) {
      planWeights = { ...ctx.weights, optTarget: trimmedOpt };
    }
  }

  // KADERPLAN: bewusste GM-Entscheidung „weniger, dafuer staerker" (hoechstens −2, nie unter Minimum + 1), protokolliert.
  // Mit der (standardmaessig abgeschalteten) Geld-Senkung FILLQB davor gilt die Grenze fuer BEIDE zusammen: hoechstens −2 gegen
  // den Identitaets-Opt, nie unter Minimum + 1 (Review K5).
  // Oekonomie des Plans fuer ein gegebenes Ziel (`weights`). Eine Funktion, damit die Rahmen-Probe der Fenster-Senkung (unten)
  // mit genau derselben Kasse, denselben Toepfen und derselben Kaderpflicht-Grenze rechnet wie der Plan selbst.
  const economyFuer = (weights: typeof planWeights, salaryCeiling: number | undefined): OrganicSquadPlanInput["economy"] => ({
    cash: planCash,
    cashBuffer: planCashBuffer,
    salaryTotal,
    boardRisk: ctx.boardRisk,
    expectedPrize: input.forecast?.expectedPrize ?? 0,
    sponsorIncome: input.forecast?.sponsorIncome ?? sponsorForecast ?? 0,
    facilityNet: input.forecast?.facilityNet ?? 0,
    netTransfer: input.forecast?.netTransfer ?? 0,
    weights,
    rosterMax: ctx.rosterMax,
    rosterMin: rosterMinSaison,
    salaryCeiling,
    // Reserve is spendable while building from min→opt: keep only the flat solvency floor here so a
    // team actually reaches its target squad, then holds the full salary-scaled reserve above opt.
    solvencyFloor: Math.max(ORGANIC_CASH_BUFFER, ruecklage),
    // Ruecklage gilt auch beim Auffuellen bis zum Kader-Minimum (faellt auf Floor 0 zurueck, wenn das Minimum sonst
    // nicht erreichbar waere). Ohne Stufe 1 undefined => bit-gleich zu vorher.
    minFillFloor: ruecklage > 0 ? ruecklage : undefined,
    feeCap,
    salaryCap,
    platzPreise: input.platzPreise,
    platzWettbewerb: input.platzWettbewerb,
    kaufGrenze: kaufRahmenFuerPlan.gedeckelt ? kaufRahmenFuerPlan.grenzeFuer : undefined,
    // Feinschliff (19.11.): Notruecklage nur, wenn der Vorstand deckelt (ab Saison 2); der Builder liest sie nur mit Kaderplan.
    notruecklage: vorstand.gedeckelt ? vorstand.kaderpflicht?.notruecklage : undefined,
    // Stempel `kiDraftKleinBudget`: nur im Draft (Saat gesetzt), sonst undefined => bit-gleich zu vorher.
    kleinBudgetPlan: input.draftSeed && kiDraftKleinBudgetFuer(input.gameState) === "neu" ? true : undefined,
    // KAUF HALTBAR (Stempel `kaufHaltbar`): erst auffuellen, und das Gehalt ueber den festen Einnahmen muss ueber die Laufzeit aus dem Polster gedeckt sein. Fehlt die Regel, undefined => bit-gleich.
    fuellenZuerst: kaufHaltbarPlan ? true : undefined,
    // GEHALT_PUFFER (KI-Klubs): das Auffuellen holt Vereinslose, die duerfen nicht an Ruecklage oder Puffer scheitern (Chris 22.12.). Keine zusaetzliche Pruefung.
    // KI_GELD_NUTZEN: Puffer-Klubs planen dieselbe Jahresrechnung, die der Kauf prueft (Gehalt ueber den festen Einnahmen kommt aus der Kasse).
    haltbarKauf: vorstand.gehalt.haltbarPufferRoh != null && gmRuecklage != null && vorstand.gehalt.haltbarFeste != null
      ? { feste: vorstand.gehalt.haltbarFeste, laufzeit: 1, nurJahr: true, abgabeMehr: (summe: number, salary: number) => apronMehr(vorstand.gehalt.haltbarApron, summe, salary) }
      : vorstand.gehalt.haltbarPufferRoh == null && !kaderSicherungAktivFuer(input.gameState) && kaufHaltbarPlan && vorstand.gehalt.haltbarFeste != null ? { feste: vorstand.gehalt.haltbarFeste, laufzeit: KAUF_HALTBAR_LAUFZEIT_SCHAETZUNG } : undefined,
    // KI_GELD_NUTZEN, nur im laufenden Startdraft: Gehaltsgrenze an den Apron-Linien (`draftApron`), ohne die Regel nur fuer Sparer-GMs.
    gehaltsGrenze: gmRuecklage != null && ligaDraftStatus != null && ligaDraftStatus !== "fertig" ? kiGeldGehaltsGrenze(input.gameState, input.team.teamId) : undefined,
    // KI_GELD_NUTZEN, nur im laufenden Startdraft: Geld ueber der Ruecklage geht in Spieler, Star-Teams frueh in Stars.
    ausgabeAnspruch: gmRuecklage != null && ligaDraftStatus != null && ligaDraftStatus !== "fertig" && vorstand.gehalt.haltbarFeste != null
      ? { ruecklage: gmRuecklage + (vorstand.hebel?.gebundenOffen ?? 0), feste: vorstand.gehalt.haltbarFeste, sterne: kiGeldSterne(input.gameState, input.team.teamId), anteil: kiGeldOffensiv(input.gameState, input.team.teamId) ? KI_OFFENSIV_PLATZ_ANTEIL : undefined }
      : undefined,
  });

  let optEntscheidung: KaderplanOptEntscheidung | undefined;
  let gmOptGesenkt = false;
  // KI_GELD_NUTZEN: „GM kompakt“ senkt das Ziel nicht mehr; nur noch ein Rahmen, der es nicht traegt (unten), darf es senken.
  if (kaderplan) {
    const anpassung = gmKaderOptAnpassung({
      bias: istKiGeldKlub(input.gameState, input.team.teamId) ? null : getTeamGeneralManager(input.gameState, input.team.teamId)?.profile?.bias ?? null,
      opt: planWeights.optTarget,
      rosterMin: rosterMinSaison,
    });
    const identitaetsOpt = ctx.weights.optTarget;
    const opt = Math.max(anpassung.opt, identitaetsOpt - GM_OPT_SENKUNG_MAX, Math.min(identitaetsOpt, rosterMinSaison + 1));
    gmOptGesenkt = anpassung.delta < 0 && opt < identitaetsOpt;
    optEntscheidung = { identitaetsOpt, optTarget: opt, gmDelta: opt - identitaetsOpt, grund: anpassung.grund };
    if (opt !== planWeights.optTarget) planWeights = { ...planWeights, optTarget: opt };
  }

  // STARTDRAFT MIT PLAN (K6, „bessere statt mehr Spieler“): das Ziel 16 gilt, „wenn das Geld es trägt“ (`ki-geld-ziel.ts`). Reicht die Startkasse nicht für so
  // viele Plätze zum Preis eines Stammspielers des Marktes, plant der KI-Klub weniger Plätze und dafür stärkere Spieler. Nie unter `KI_DRAFT_KADER_UNTERGRENZE`.
  if (KI_DRAFT_KADER_NACH_KASSE && draftPlan && istKiGeldKlub(input.gameState, input.team.teamId)) {
    const startKasse = input.gameState.seasonState.ligaDraft?.teams?.[input.team.teamId]?.startKasse ?? ctx.cash;
    const tragbar = draftKaderTragbar(startKasse, input.gameState, rosterMinSaison);
    if (tragbar < planWeights.optTarget) {
      const grund = `Startkasse traegt ${tragbar} Stammplaetze: Opt ${planWeights.optTarget} -> ${tragbar}, weniger Spieler, dafuer staerker`;
      planWeights = { ...planWeights, optTarget: tragbar };
      gmOptGesenkt = true;
      if (optEntscheidung) {
        optEntscheidung = { ...optEntscheidung, optTarget: tragbar, gmDelta: tragbar - optEntscheidung.identitaetsOpt, grund: optEntscheidung.grund ? `${optEntscheidung.grund}; ${grund}` : grund };
      }
    }
  }

  // FENSTER AUF OPT, Hebel (b) (PM-Entscheidung 19.11. im Rahmen von Chris' Regel „GM darf Opt um bis zu 2 senken, bewusst einen
  // weniger dafuer staerker; aber nie nur bis Minimum"): traegt der Rahmen die Plaetze bis Opt nur zu Fuellerpreisen (< Platzpreis
  // 12), senkt der GM das Ziel — hoechstens bis zur bestehenden Grenze (Identitaets-Opt − 2, nie unter Minimum + 1) — auf das groesste
  // Ziel, das der Rahmen ganz zum Platzpreis traegt, und kauft dafuer staerkere Spieler. Nur im Fenster ab Saison 2: der
  // Saison-1-Draft plant aus dem vollen Startbudget und bleibt unveraendert. `docs/design/fenster-auf-opt-18-11.md` Abschnitt 3a.
  // Feinschliff (19.11.): mit EINEM Platz Luft — das Ziel gilt nur als getragen, wenn der Rahmen auch noch einen weiteren Platz
  // zum Platzpreis traegt. Der Planer kauft vor dem letzten Platz staerkere (teurere) Spieler als die reservierten billigsten
  // 12er; auf Kante gerechnet reichte es fuer den letzten Platz dann nur fuer einen Fueller (gemessen 3 / 5 `fueller_rueckfall`).
  const rosterMax = ctx.rosterMax ?? rosterMaxSaison;
  const traegtZumPlatzpreis = (opt: number): boolean => {
    if (startingSquad.length >= opt) return true;
    const mitLuft = Math.min(opt + 1, rosterMax);
    const probe: OrganicSquadPlanInput = {
      startingSquad,
      candidates,
      identityAxisWeights: ctx.identityAxisWeights,
      disciplines: ctx.disciplines,
      economy: economyFuer({ ...planWeights, optTarget: mitLuft }, undefined),
      draftSeed: null,
      kaderplan: { gmOptGesenkt: true },
    };
    return kaderplanRahmen(probe, createOrganicPlanStepState(probe)).plaetze >= mitLuft;
  };
  if (kaderplan && optEntscheidung && !istSaisonEins(input.gameState) && startingSquad.length < planWeights.optTarget) {
    const identitaetsOpt = optEntscheidung.identitaetsOpt;
    const boden = Math.max(identitaetsOpt - GM_OPT_SENKUNG_MAX, Math.min(identitaetsOpt, rosterMinSaison + 1));
    const vorher = planWeights.optTarget;
    let opt = vorher;
    while (opt > boden && !traegtZumPlatzpreis(opt)) opt -= 1;
    if (opt < vorher) {
      gmOptGesenkt = true;
      planWeights = { ...planWeights, optTarget: opt };
      const rahmenText = `Rahmen traegt Opt ${vorher} nur mit Fuellern: Opt ${vorher} -> ${opt}, weniger Spieler, dafuer staerker`;
      optEntscheidung = {
        identitaetsOpt,
        optTarget: opt,
        gmDelta: opt - identitaetsOpt,
        grund: optEntscheidung.grund ? `${optEntscheidung.grund}; ${rahmenText}` : `GM ${rahmenText}`,
      };
    }
  }

  /**
   * TIEFEN-AUFSTOCKUNG (Chris 24.11., Stempel `verkaufSchwellen`): „Wichtig ist nur, dass die Teams das auf dem Schirm haben mit den
   * Verletzungen und dass es anstrengend wird, wenn du nur 9 oder 10 Spieler hast. Und dass es einfacher ist, wenn du deine Last ein
   * bisschen verteilen kannst mit zum Beispiel 14 Spielern. … Das soll ja dann der Planner bestimmen.“ Das Gegenstueck zur Senkung
   * oben: traegt der Rahmen (Kasse, Toepfe, Vorstand, Kaderpflicht-Grenze) einen weiteren Platz zum Platzpreis MIT Luft, und liegt die
   * Einsatzquote (Spieler je Spieltag / Kader) noch ueber dem Belastungsziel des Teams, hebt der GM das Ziel um einen Platz — hoechstens
   * `TIEFE_AUFSTOCKUNG_MAX` ueber den Identitaets-Opt und nie ueber das Kader-Maximum. Das Belastungsziel folgt dem Charakter: ein
   * Tiefen-GM will mehr Koerper, ein Elite-GM weniger. Nur im Fenster ab Saison 2, nie nach einer Senkung; der Saison-1-Draft bleibt.
   * Ein Team, das viel verkauft hat und Geld hat, fuellt so auf 12 bis 14 auf; ein knappes bleibt bei seinem Opt.
   */
  if (
    kaderplan &&
    optEntscheidung &&
    !gmOptGesenkt &&
    !istSaisonEins(input.gameState) &&
    wirtschaftsRegel(input.gameState, "verkaufSchwellen") === "neu"
  ) {
    const vorher = planWeights.optTarget;
    const aufstockung = planeTiefenAufstockung({
      opt: vorher,
      identitaetsOpt: optEntscheidung.identitaetsOpt,
      rosterMax,
      spieltagsBedarf: mittlererSpieltagsBedarf(input.gameState),
      bias: getTeamGeneralManager(input.gameState, input.team.teamId)?.profile?.bias ?? null,
      traegt: traegtZumPlatzpreis,
    });
    if (aufstockung.opt > vorher) {
      planWeights = { ...planWeights, optTarget: aufstockung.opt };
      const text = `Tiefe: Einsatzquote ${aufstockung.einsatzVorher.toFixed(2)} ueber Ziel ${aufstockung.belastungsZiel.toFixed(2)}, Rahmen traegt mehr: Opt ${vorher} -> ${aufstockung.opt}`;
      optEntscheidung = {
        ...optEntscheidung,
        optTarget: aufstockung.opt,
        gmDelta: aufstockung.opt - optEntscheidung.identitaetsOpt,
        grund: optEntscheidung.grund ? `${optEntscheidung.grund}; ${text}` : `GM ${text}`,
      };
    }
  }

  // ANPASSUNG COMPOSE (flag-gated): derive an EXPLICIT target role pyramid for this team and hand it to
  // buildOrganicSquadPlan as a soft utility nudge (see composition-plan.ts + utility.ts compositionValue).
  // Reuses the SAME premium-appetite/cap derivation the S1/S2 market-pick planner already uses — no new
  // magic numbers here. Deliberately built AFTER the FILLQ_B opt-trim above so the plan targets the final
  // (possibly trimmed) optTarget, not the pre-trim one.
  let composition: { counts: Record<MarketBracketLane, number>; brackets: ReturnType<typeof buildLeagueMarketBrackets> } | undefined;
  let superstarLizenz: boolean | null = null;
  if (COMPOSE_ENABLED) {
    const brackets = buildLeagueMarketBrackets(candidates.map((view) => view.marketValue));
    const existingTiers: Record<MarketBracketLane, number> = {
      superstar: 0,
      star: 0,
      core: 0,
      depth: 0,
      backup: 0,
      reserve: 0,
    };
    for (const view of startingSquad) {
      existingTiers[classifyCompositionLane(view.marketValue, brackets)] += 1;
    }
    // computeIdentityLaneAppetite + applyGmBiasToLaneAppetite already derive premiumCap/superstarCap
    // internally via deriveLaneCapsFromAppetite (ai-needs-picks-compare-service.ts:2063,2090,2141) — the
    // returned lanePhilosophy.premiumCap/premiumAppetite ARE that function's output for the final (post-GM-
    // tilt) premiumAppetite, so reading them off lanePhilosophy directly avoids a redundant second call.
    // superstarCap, however, is NOT taken from lanePhilosophy any more (see MARQUEE license derivation
    // below) — the identity-only premiumAppetite formula folds `(1 − financesN)` in, so it systematically
    // under-scores exactly the richest star-chasing clubs for the Superstar slot; premiumCap/Star stay on
    // the original appetite path (that balancing knob is unaffected, only Superstar moves to the league
    // license).
    const gmProfile = getTeamGeneralManager(input.gameState, input.team.teamId)?.profile ?? null;
    const lanePhilosophy = applyGmBiasToLaneAppetite(computeIdentityLaneAppetite(input.identity ?? null), gmProfile);

    // League-scaled marquee target price: MARQUEE_TARGET_MW_FLOOR (~75) is only a LOWER bound — the actual
    // price rides the league's own top-end candidate pricing (98th percentile), so a late-season inflated
    // league naturally prices its marquee at ~85-90 MW instead of staying pinned at the S1 floor forever.
    // Computed once per call from THIS team's candidate pool and reused for every team below (a league-wide
    // scalar this draft pass, not a per-team one — matches how `brackets` itself is reused).
    const marqueeTargetMw = Math.max(
      MARQUEE_TARGET_MW_FLOOR,
      quantilePrice(candidates.map((view) => view.marketValue), 0.98),
    );

    // MARQUEE league license derivation (marquee-eligibility.ts): built fresh from gameState on every call,
    // over ALL teams, so — being a pure function of gameState — it returns the SAME license set for every
    // team call that sees the same gameState snapshot (a scarce league-wide resource, not a per-team roll).
    // Because this runs once per team INSIDE a sequential draft pass, gameState (rosters/cash) shifts a
    // little call to call as earlier teams' picks land, so the license set can drift slightly over the
    // course of one pass — acceptable here (same tradeoff `brackets` above already makes) since the goal is
    // "the league licenses ~2-3 teams this pass", not perfect single-snapshot simultaneity.
    const leagueInput: MarqueeLicenseTeamInput[] = (input.gameState.teams ?? []).map((leagueTeam) => {
      const leagueIdentity = (input.gameState.teamIdentities ?? []).find((i) => i.teamId === leagueTeam.teamId) ?? null;
      const leagueGmProfile = getTeamGeneralManager(input.gameState, leagueTeam.teamId)?.profile ?? null;
      const rosterMarketValues = resolveRosterMarketValues(input.gameState, leagueTeam.teamId);
      const rosterSize = rosterMarketValues.length;
      const leagueSlotsToFill = Math.max(1, (leagueIdentity?.playerOpt ?? rosterMinSaison) - rosterSize);
      const ssPlanCost = marqueeTargetMw + Math.max(0, leagueSlotsToFill - 1) * brackets.depth.floorMw;
      return {
        teamId: leagueTeam.teamId,
        ambitionN: normId(leagueIdentity?.ambition),
        starPriority: leagueGmProfile?.bias?.starPriority ?? 5,
        archetype: leagueGmProfile?.archetype ?? "",
        spendableNet: (leagueTeam.cash ?? 0) - ORGANIC_CASH_BUFFER,
        ssPlanCost,
        existingSuperstarCount: rosterMarketValues.filter((mv) => mv >= brackets.superstar.floorMw).length,
      };
    });
    const licenses = deriveLeagueSuperstarLicenses(leagueInput);
    superstarLizenz = input.superstarLizenz ?? licenses.has(input.team.teamId);

    const counts = deriveCompositionCounts({
      optTarget: planWeights.optTarget,
      existingTiers,
      spendableNet: planCash - Math.max(ORGANIC_CASH_BUFFER, ruecklage),
      brackets,
      premiumAppetite: lanePhilosophy.premiumAppetite,
      premiumCap: lanePhilosophy.premiumCap,
      superstarCap: superstarLizenz ? 1 : 0,
      rosterMin: rosterMinSaison,
      marqueeTargetMw,
    });
    composition = { counts, brackets };
  }

  // ANPASSUNG SALCEIL (flag-gated OLY_SALARY_CEILING_V2, default AUS nach A/B — see salary-ceiling.ts and the flag
  // doc above). Computed AFTER composition (order doesn't matter between them — independent inputs) but
  // before the plan call since buildOrganicSquadPlan needs it on economy. An ADDITIONAL cap on top of the
  // existing cash/fee budgeting (never a replacement) — see draft-builder.ts's salaryCeilingActive gate.
  const salaryCeilingDebug = SALARY_CEILING_V2_ENABLED
    ? computeTeamSalaryCeiling(input.gameState, input.team.teamId, { teamCash: planCash })
    : undefined;

  const planInput: OrganicSquadPlanInput = {
    startingSquad,
    candidates,
    identityAxisWeights: ctx.identityAxisWeights,
    disciplines: ctx.disciplines,
    composition,
    ...(ligaFeld ? { ligaFeld } : {}),
    // KI_GELD_NUTZEN: fuer KI-Klubs ist die Puffer-Rechnung die Grenze, nicht die Gehaltsdecke aus der Haltung.
    economy: economyFuer(planWeights, gmRuecklage != null ? undefined : salaryCeilingDebug?.salaryCeiling),
    draftSeed: input.draftSeed ?? null,
    ...(stufenProfil && stufenProfil.draftZufall !== 1 ? { draftZufall: stufenProfil.draftZufall } : {}),
    ...(kaderBank ? { kaderBank } : {}),
    // KI_KLUB_WISSEN: vor dem Kauf erfragt das Team den genauen Preis (wie der Mensch im Draft); die Merkliste (`marktModus`) rechnet nur mit der Schätzung.
    ...(klubWissen && !input.marktModus ? { preisErfragen: preisAuskunftFuer(input.gameState, input.candidates) } : {}),
    // Nur gesetzt, wenn der Kaderplan laeuft (sonst fehlt das Feld: Builder bit-gleich zum Stand davor).
    ...(kaderplan ? { kaderplan: { gmOptGesenkt } } : {}),
  };

  return {
    planInput,
    optTarget: planWeights.optTarget,
    ruecklage,
    superstarLizenz,
    optEntscheidung,
    salaryCeilingDebug,
    ruecklageDebug,
    vorstandDebug: vorstand,
    sponsorForecast,
  };
}

/**
 * Small positive sell-utility floor: a player is only sold when its sellUtility STRICTLY exceeds this.
 * sellUtility already goes negative for a key starter (high wWin·ΔStrength loss beats its wThrift·sale
 * value), so this floor mainly stops churning out ~break-even bodies; the real "keep vs. sell" line is
 * the utility sign, not this constant.
 */
const SELL_THRESHOLD = 0;

/**
 * RELAXED sell floor used ONLY while the roster still sits ABOVE the team's own optTarget (see the sell
 * loop below). "Über-opt = Überschuss abschälen, Slot freimachen": a team above its opt is carrying
 * surplus it doesn't need for its own (GM/identity-derived) target size, so it should shed weak/redundant
 * bodies toward opt even when they don't clear the normal profit/coverage SELL_THRESHOLD — the freed slot
 * and cash are the point, not a break-even sale. optTarget already encodes the archetype (elite_curator
 * ~8, depth_spammer ~14), so shedding toward it is automatically identity-aware: a small-elite club sheds
 * hard down to its lean core, a broad club barely sheds at all once it's within its own (larger) opt.
 * Deliberately still a real floor, not -Infinity: a sole-coverage player or a key starter scores strongly
 * negative sellUtility (large wWin·ΔStrength loss), well below this line, so the core and discipline
 * coverage stay protected even under opt-surplus pressure — only genuinely weak/duplicated surplus clears
 * it. Tuned empirically against the lean-transition harness (see draft-adapter tests / balancing notes).
 */
const OPT_SURPLUS_SELL_THRESHOLD = -18;

/**
 * Small additive jitter (in sellUtility units) applied ONLY inside the greedy sell comparison, keyed by
 * `${draftSeed}:${playerId}` (hash-based, reproducible — no Math.random). Mirrors ORGANIC_DRAFT_JITTER
 * in draft-builder.ts but for the sell path, with its OWN env knob so buy/sell variance can be tuned
 * independently. Default 8 — deliberately WEAKER than the buy default (15): selling is more consequential
 * (shedding a real body), so the jitter only nudges WHICH near-equal surplus/flip gets shed, never flips
 * a clear keep-vs-sell call. Only engages when a draftSeed is passed (real runs); pure unit tests pass no
 * seed and stay deterministic. ENV-overridable (OLY_ORGANIC_SELL_JITTER, 0 disables).
 */
const ORGANIC_SELL_JITTER = Number(process.env.OLY_ORGANIC_SELL_JITTER ?? 8) || 0;

/**
 * WEAK-TEAM UPGRADE SWAP (flag OLY_WEAK_TEAM_UPGRADE_SWAP, default ON; =0 opts out).
 *
 * Multi-season measurement showed the "poor get poorer" driver behind a widening top/bottom wealth gap
 * (Schere > 2×): weak clubs bank sponsor income they never convert into squad value. Their cash/MW ran
 * ~0.8–1.1 (cash worth as much as the whole squad) vs ~0.5 for strong clubs, and their market value
 * stagnated season over season. Root cause: the sell loop below NEVER sheds at/below optTarget ("refilling
 * below opt is the buy side's job"), so a club sitting at opt with a weak, cheap core sells nobody, the
 * additive preseason buy has no free slot to upgrade into, and the club hoards cash forever.
 *
 * Fix: after the normal surplus/profit sells, a cash-rich HOARDER (high cash/MW) sitting at/below opt sheds
 * its single least-valuable KEEPER (highest sellUtility among the remaining held — the body whose removal
 * costs the least strength) to FREE a slot. The preseason organic buy cycle then refills that slot with the
 * best player the hoarded cash can afford → cash converts into market value, lifting the bottom of the table.
 *
 * Self-targeting + conservative: the cash/MW gate only fires for genuine hoarders, so strong clubs (low
 * cash/MW) are untouched; it only runs at SEASON END (allowBelowMin, so the freed slot is safely refilled in
 * preseason, never mid-window); it is bounded to 1–2 swaps/season; and it only fires when the hoarded cash
 * can actually fund a MEANINGFUL upgrade over the shed body (uplift gate), never a lateral churn.
 */
// DEFAULT OFF (opt-in via OLY_WEAK_TEAM_UPGRADE_SWAP=1). A same-seed A/B showed this swap is NET-NEGATIVE:
// bottom-5 clubs ended ~20 MW LOWER with it on than off. The "weakest keeper" it sheds has negative
// sellUtility (it still contributes strength), so selling it and rebuying from the picked-over free-agent
// pool — plus buy premium and a higher wage bill — DESTROYS value instead of converting cash into quality.
// Kept behind an opt-in flag (with its tests/instrumentation) pending a corrected matched-upgrade design
// that verifies the replacement actually beats the shed player before committing the sell.
function isWeakTeamUpgradeSwapEnabled(): boolean {
  return process.env.OLY_WEAK_TEAM_UPGRADE_SWAP === "1";
}
/**
 * cash/MW at/above which a club counts as a hoarder eligible for one upgrade swap. Strong clubs run ~0.5,
 * so 0.65 stays clear of them while catching more of the weak/mid hoarders each season (0.75 left the
 * just-under-threshold tier — bottom cash/MW ~0.65–0.75 — unconverted in S1/S3/S5). Because a swap lowers a
 * club's cash/MW next season, a lower gate keeps topping up the NEXT tier of hoarders instead of firing hard
 * once and then going quiet — the season-to-season consistency lever.
 */
const UPGRADE_SWAP_CASH_TO_MW = Number(process.env.OLY_UPGRADE_SWAP_CASH_TO_MW ?? 0.65) || 0.65;
/** cash/MW at/above which a deep hoarder (cash ≈ whole squad value) may make TWO swaps in one season. */
const UPGRADE_SWAP_CASH_TO_MW_STRONG = Number(process.env.OLY_UPGRADE_SWAP_CASH_TO_MW_STRONG ?? 0.85) || 0.85;
/** Replacement budget (cash + proceeds − buffer) must clear this multiple of the shed MW → a real upgrade. */
const UPGRADE_SWAP_UPLIFT = Number(process.env.OLY_UPGRADE_SWAP_UPLIFT ?? 1.5) || 1.5;
/** Absolute headroom (MW) the replacement budget must also clear, so tiny-MW swaps still need real cash. */
const UPGRADE_SWAP_MIN_HEADROOM = Number(process.env.OLY_UPGRADE_SWAP_MIN_HEADROOM ?? 10) || 10;

/**
 * Review 22.11. Befund 3: KERNSCHUTZ. Die besten drei Spieler eines Kaders (nach Staerke-Qualitaet) verkauft ein Team nur noch in
 * Finanznot (Kasse unter dem Puffer). Gemessen verkaufte ein sparsames Team (D-L) in zwei Fenstern seine Top-5-Eignung 45 bis 50
 * zum Marktwert und kaufte 11 bis 21 zurueck, obwohl der freie Pool im Median 57,8 hielt: der Verkaufserloes (`wThrift x saleValue`)
 * schlug den Staerkeverlust, solange der Vorstand den Abstieg nicht bestrafte. 0 oder `OLY_KI_KERNSCHUTZ=0` schaltet ab.
 */
const KERNSCHUTZ_ANZAHL = 3;
/**
 * Chris 22.11. (Runde 2, Punkt 10): „das ist ja auch eine valide Moeglichkeit, dann Cash zu generieren“. Ein Kernspieler geht auch ohne
 * Finanznot weg, wenn das Angebot (realisierter Verkaufspreis, nach allen Abschlaegen) ueber einem Vielfachen seines Marktwerts liegt;
 * je besser der Spieler im eigenen Kader, desto hoeher die Schwelle: Rang 1 = 1,5, Rang 2 = 1,4, Rang 3 = 1,3.
 */
export const KERN_ANGEBOT_FAKTOR = [1.5, 1.4, 1.3] as const;
/** Reicht das Angebot (realisierter Preis / Marktwert) fuer einen Kernspieler dieses Rangs (0 = bester)? */
export function kernAngebotGenuegt(rang: number, faktor: number | null): boolean {
  return faktor != null && faktor >= KERN_ANGEBOT_FAKTOR[Math.min(Math.max(0, rang), KERN_ANGEBOT_FAKTOR.length - 1)]!;
}
/**
 * VERKAUF ALS KOSTEN-NUTZEN-ABWAEGUNG (24.11., Regel-Stempel `verkaufSchwellen`, docs/design/verkauf-restgehalt-24-11.md Abschnitt 9).
 *
 * Chris (24.11.): „Das muss balanciert sein zwischen, okay, das ist ein gutes Angebot, aber der Spieler hat ja auch in seinem Bracket
 * ueberperformt. … es ist immer Kosten-Nutzen-Verhaeltnis.“ Die starre Gewinnmitnahme ab 1,1 x Marktwert (Abschnitt 8) und die
 * Vertragsende-Schwellen (klar schwach, Ueberschuss ueber Opt, Abschnitt 7) sind ersetzt durch EINE Abwaegung je Spieler in Credits
 * (`verkaufsAbwaegung` in utility.ts): Erloes gegen Haltewert (Marktwert x Leistung x Team-Bedeutung), Ersatzrisiko, Wechselkosten,
 * Gehaltsbilanz, Kadertiefe als Belastungskosten, Liquiditaet in Finanznot, Marge und Bauchgefuehl nach Team-Charakter. Sie gilt im
 * Fenster und am Vertragsende gleich.
 *
 * KEINE KADERGROESSEN-BREMSE (Chris 24.11., „fuer immer“): „Es ist immer erlaubt, alle moeglichen Spieler zu verkaufen.“ Keine
 * Untergrenze, keine Hoechstzahl; die Kadertiefe steckt nur als Kostenkurve in der Abwaegung (Belastung je Spieler), Verkaeufe unter
 * Marktwert sind erlaubt. Kernschutz (Angebot 1,5 / 1,4 / 1,3 x MW fuer die besten drei), Restgehalt netto und „frisch verlaengert“
 * bleiben Wert-Regeln.
 */
/**
 * Verkauf mit offenem Restgehalt (Stempel `verkaufSchwellen`): netto (realisierter Preis minus Rest-Buyout) mindestens dieser Anteil
 * am Marktwert — der Brutto-Preis muss also klar ueber dem Marktwert liegen (Chris: „wenn der Verkaufswert deutlich ueber dem MW
 * liegt“). Das gilt auch in Finanznot: der Planer zahlt nie Restgehalt vor, um Liquiditaet zu schaffen; dafuer gibt es den
 * Kassensturz (Ruecklage, Kredit, Notkredit, Notverkauf).
 */
export const RESTGEHALT_NETTO_MINDESTANTEIL = 0.9;
// Mit Stempel `vertragsPlan` (Chris 25.11.) ersetzt der VERTRAGSWERT diese Sperre in Abwaegung, Umbau und Tausch: ein Spieler mit
// Vertrag geht, wenn Netto (Preis − Restgehalt) mehr bringt als W (Nutzen der Restjahre − deren Gehalt + Fortsetzung). Uebrig bleibt nur:
// kein Verkauf, der die Kasse netto belastet (Netto <= 0 bei offenem Restgehalt) — dafuer gibt es die Vertragsaufloesung.

/** Lohnt sich ein Verkauf mit offenem Restgehalt? Rein, fuer Planer und Waechter. */
export function restgehaltVerkaufLohnt(input: { marketValue: number; realizedPrice: number; openBuyout: number }): boolean {
  if (!(input.openBuyout > 0)) return true;
  const netto = input.realizedPrice - input.openBuyout;
  return netto > 0 && netto >= RESTGEHALT_NETTO_MINDESTANTEIL * Math.max(0, input.marketValue);
}

/**
 * Spieler, deren Vertrag seit der letzten Verlaengerung nicht gealtert ist (letztes Vertragsereignis = `contract_renewed` und die
 * Laufzeit steht noch auf der neuen Laufzeit). Die KI verkauft sie nicht freiwillig: Verlaengern und sofort verkaufen hiesse, das
 * Gehalt des gerade unterschriebenen Vertrags als Abloese zu zahlen (verkauf-restgehalt-24-11.md Abschnitt 1).
 */
export function frischVerlaengerteSpieler(gameState: GameState, teamId: string): Set<string> {
  const letztes = new Map<string, { eventType: string; newLength: number | null; timestamp: string }>();
  for (const e of gameState.seasonState?.contractEvents ?? []) {
    if (e.teamId !== teamId) continue;
    const vorher = letztes.get(e.playerId);
    if (!vorher || (e.timestamp ?? "") >= vorher.timestamp) {
      letztes.set(e.playerId, { eventType: e.eventType, newLength: e.newLength ?? null, timestamp: e.timestamp ?? "" });
    }
  }
  const aus = new Set<string>();
  for (const entry of gameState.rosters ?? []) {
    if (entry.teamId !== teamId) continue;
    const e = letztes.get(entry.playerId);
    if (e?.eventType === "contract_renewed" && e.newLength != null && Math.max(0, Math.round(entry.contractLength ?? 0)) === e.newLength) {
      aus.add(entry.playerId);
    }
  }
  return aus;
}

/** Messspur (Prozess-global, nur mit `OLY_KERN_VERKAUF_LOG=1`, fuer Messskripte): jeder geplante Verkauf eines Kernspielers samt Faktor und Grund. */
export const KERN_VERKAUF_LOG: Array<{ teamId: string; playerId: string; rang: number; faktor: number | null; grund: "gutes_angebot" | "finanznot" }> = [];

export type OrganicSellDecision = {
  /** Domain player id (matches OrganicPlayerView.playerId / Player.id). */
  playerId: string;
  /** 0-based order in which this sell was chosen. */
  step: number;
  /** The sell utility at the moment it was chosen (for the decision log / diagnostics). */
  utility: number;
  /** Optional tag: "upgrade_churn" for a weak-team hoarder swap-out (see UPGRADE_SWAP docs), else undefined. */
  reason?: "upgrade_churn";
  /**
   * Warum der Abgang sich lohnt (nur mit Stempel `verkaufSchwellen`): `kosten_nutzen` = die Abwaegung (`abwaegung`) ergab einen
   * positiven Vorteil; `upgrade_churn` = Upgrade-Tausch. Fuer Protokoll und Messung.
   */
  abgangsGrund?: "kosten_nutzen" | "cash_verkauf" | "ausgleich" | "umbau" | "tausch_kredit" | "upgrade_churn" | "lore";
  /** Bei `umbau`: der durchgerechnete Plan (Verkauf + Nachkauf gegen Halten + Nachkauf). */
  umbau?: UmbauPlan;
  /** Die Abwaegung im Moment der Entscheidung (nur mit Stempel `verkaufSchwellen`), alle Posten in C. */
  abwaegung?: VerkaufsAbwaegung;
};

export type OrganicSellPlanInput = {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null | undefined;
  /** Players currently on the roster (domain Players; their disciplines drive coverage). */
  roster: Player[];
  /**
   * Optional cost basis per playerId (the roster entry's `purchasePrice`). Feeds the profit-flip term
   * in sellUtility so a trader club sheds players it can flip at a gain. Absent ⇒ no profit signal.
   */
  purchasePriceByPlayerId?: Record<string, number>;
  /**
   * At SEASON END the roster may shed below ROSTER_MIN (empty is fine — preseason rebuilds). Pass true
   * there so profit/surplus sells fire even when the draft left the team exactly at min. In-season
   * mid-window contexts leave it false to keep a fieldable squad. Mit Stempel `verkaufSchwellen: neu` ohne Wirkung: es gibt keine
   * Kadergroessen-Untergrenze fuer Verkaeufe (Chris 24.11.), wer unter das Minimum verkauft, kauft im Fenster nach.
   */
  allowBelowMin?: boolean;
  /** Conservative forecast planning inputs (mirrors the draft planner; optional). */
  forecast?: {
    expectedPrize?: number;
    sponsorIncome?: number;
    facilityNet?: number;
    netTransfer?: number;
  };
  /** Optional per-(save, team) seed for the reproducible sell-utility jitter (see ORGANIC_SELL_JITTER). */
  draftSeed?: string | null;
  /**
   * Plan fuer die Entscheidung am VERTRAGSENDE (Verkaufsabsicht vor dem Vertrags-Tick, `lib/contracts/ki-verkaufsabsicht-saisonende.ts`).
   * Nur Kennzeichnung: mit Stempel `verkaufSchwellen: neu` gilt am Vertragsende dieselbe Kosten-Nutzen-Abwaegung wie im Fenster (das
   * Angebot ist dort der Abgangswert, Restgehalt gibt es keins); ohne Stempel ohne Wirkung.
   */
  vertragsende?: boolean;
  /**
   * Markt fuer die Umbau-Plaene (Team-Blick, Stempel `verkaufSchwellen`): freie Spieler, die der Kaufplaner nachkaufen koennte. Fehlt er,
   * nimmt der Planer die freien Spieler aus dem Spielstand (nicht im Kader, Marktwert > 0, nicht verkaufsgesperrt).
   */
  marktKandidaten?: Player[] | null;
};

export type OrganicSellPlanResult = {
  /** Ordered list of players to sell (highest sell-utility first). */
  decisions: OrganicSellDecision[];
  finalCash: number;
  finalRosterSize: number;
  optTarget: number;
};

/**
 * Estimate the REALIZED (Stage-B, pre-floor) sale price for one rostered player — the natural market
 * price including the sell-pricing multiplier (seasonStart × timing × liquidation × identityFit), NOT
 * the rosier base-only MW the greedy loop credits to cash. Used by the "think twice" floor gate to
 * detect a voluntary sale that would eat a big haircut (loss > max(25 % MW, 5 mio)).
 *
 * Reads only the passed gameState (no mutation). Returns null when the price cannot be estimated —
 * missing market value, no live roster entry (partial test fixtures), or any pricing error — so the
 * gate degrades to a no-op and prior behaviour is preserved rather than crashing the pure planner.
 */
function estimateRealizedSellPrice(
  gameState: GameState,
  teamId: string,
  player: Player | null,
  rosterEntry: RosterEntry | null,
  rosterAfter: number,
): number | null {
  return schaetzeVerkaufsAngebot(gameState, teamId, player, rosterEntry, rosterAfter).preis;
}

/**
 * Das Angebot fuer einen Spieler: realisierter Preis wie `estimateRealizedSellPrice` und der LEISTUNGSFAKTOR daraus — der Verkaufsfaktor
 * aus dem Rang im eigenen MW-Bracket (`buildTransfermarktSaleFactorBreakdown`, Ueber-/Unterleistung), ohne die Marktlage
 * (Saisonstart, Zeitpunkt, Kaderdruck, Passung). Fuer die Kosten-Nutzen-Abwaegung (`verkaufsAbwaegung`). Ohne Rangliste Faktor 1.
 */
function schaetzeVerkaufsAngebot(
  gameState: GameState,
  teamId: string,
  player: Player | null,
  rosterEntry: RosterEntry | null,
  rosterAfter: number,
): { preis: number | null; leistungsFaktor: number } {
  if (!player || !rosterEntry) {
    return { preis: null, leistungsFaktor: 1 };
  }
  try {
    const base = buildTransfermarktSaleFactorBreakdown(gameState, player, rosterEntry);
    if (base.baseMarketValue == null) {
      return { preis: null, leistungsFaktor: 1 };
    }
    const leistungsFaktor = base.saleFactor != null && Number.isFinite(base.saleFactor) && base.saleFactor > 0 ? base.saleFactor : 1;
    const priced = applySellPricingPolicyToBreakdown({
      gameState,
      teamId,
      player,
      rosterEntry,
      baseBreakdown: base,
      rosterAfter,
    });
    const realized = priced.preFloorSalePrice ?? priced.breakdown.salePrice ?? null;
    // ABGABE_AUFLOESUNG (Stempel `abgabeAufloesung`): ohne Kaeufer gibt es keinen Preis (Erloes 0); die Abfindung steht als Restgehalt in `buyoutByPlayerId`.
    if (realized != null && Number.isFinite(realized) && marktAbgabeFuer(gameState, rosterEntry)) return { preis: 0, leistungsFaktor };
    return { preis: realized != null && Number.isFinite(realized) ? realized : null, leistungsFaktor };
  } catch {
    return { preis: null, leistungsFaktor: 1 };
  }
}

/**
 * Spieler je Spieltag im Mittel ueber den Spielplan (`resolveMatchdayPlayerDemand`, Summe beider Disziplinen). Grundlage der
 * Belastung je Spieler in der Verkaufs-Abwaegung (Tiefenkosten) und der Tiefen-Aufstockung im Kaufplan. Ohne Spielplan der
 * Standard aus `VERKAUFS_ABWAEGUNG.BEDARF_STANDARD`.
 */
export function mittlererSpieltagsBedarf(gameState: Pick<GameState, "seasonState">): number {
  const werte: number[] = [];
  for (const zeile of gameState.seasonState?.disciplineSchedule ?? []) {
    const bedarf = resolveMatchdayPlayerDemand(gameState, zeile.matchdayId);
    if (bedarf != null) werte.push(bedarf);
  }
  return werte.length > 0 ? werte.reduce((a, b) => a + b, 0) / werte.length : VERKAUFS_ABWAEGUNG.BEDARF_STANDARD;
}

/**
 * TEAM-BLICK (Chris 25.11., Stempel `verkaufSchwellen`, docs/design/verkauf-restgehalt-24-11.md Abschnitt 10): Konstanten der
 * Portfolio-Stufe in `planOrganicSellsForTeam`.
 *  - KNAPP_GEHALT_ANTEIL: knapp bei Kasse heisst Kasse unter max(Puffer, dieser Anteil x Jahresgehalt des Kaders); der Abstand ist
 *    der Liquiditaetsdruck der Abwaegung (Cash-Verkauf ohne Nachbesetzung, wenn die Tiefe es traegt).
 *  - UMBAU_*: Umbau-Plaene „teuren verkaufen, mit dem Erloes nachkaufen“ gegen „halten“, je Runde die UMBAU_KANDIDATEN teuersten
 *    Spieler mit Angebot ueber dem Marktwert, hoechstens UMBAU_MAX_RUNDEN Runden; Risiko UMBAU_RISIKO x Abloesen der Nachkaeufe;
 *    Gehalt ueber UMBAU_GEHALT_HORIZONT Saisons; der Markt wird fuer die Rechnung auf UMBAU_MARKT_MAX Spieler gleichmaessig ueber die
 *    Preise ausgeduennt.
 */
export const KNAPP_GEHALT_ANTEIL = 0.5;
export const UMBAU_MAX_RUNDEN = 2;
export const UMBAU_KANDIDATEN = 2;
export const UMBAU_RISIKO = 0.1;
export const UMBAU_GEHALT_HORIZONT = 1;
export const UMBAU_MARKT_MAX = 150;
/** „Teuer“ fuer einen Umbau: Marktwert mindestens dieses Vielfache des Kader-Medians. */
export const UMBAU_TEUER_FAKTOR = 1.25;
/** Ein Kernspieler (beste drei) geht im Umbau nur bei einem Angebot ab diesem Vielfachen des Marktwerts (sonst Kernschutz 1,5/1,4/1,3). */
export const UMBAU_KERN_ANGEBOT = 1.1;
/** Kreditwunsch fuer einen Qualitaetstausch: der Marktwert an diesem Quantil des Markts (ein klar guter Spieler). */
export const TAUSCH_KREDIT_MARKTQUANTIL = 0.8;

function quantilMarktwert(markt: Player[], q: number): number {
  const werte = markt.map((player) => player.marketValue ?? 0).filter((wert) => wert > 0).sort((a, b) => a - b);
  if (werte.length === 0) return 0;
  return werte[Math.min(werte.length - 1, Math.floor(q * (werte.length - 1)))]!;
}

/** Ergebnis eines durchgerechneten Nachkaufs (Umbau-Plan bzw. Halten), Werte in C bzw. Qualitaetspunkten. */
export type UmbauPlan = {
  /** Bewertung: Punktwert x Staerke der besten 6 + Kasse + Kaderwert nach den Kaeufen − Gehalt (Horizont). */
  wert: number;
  /** Summe der Qualitaet der besten 6 nach dem Nachkauf (Achsen nach Bedarf des Teams). */
  staerke: number;
  kasse: number;
  gehalt: number;
  kaeufe: number;
  abloesen: number;
  kader: number;
  /** Vergleich: derselbe Nachkauf, wenn das Team haelt. */
  haltenWert?: number;
  haltenStaerke?: number;
  haltenKaeufe?: number;
  /** Bei `tausch_kredit`: geplanter Kredit und seine Zinskosten ueber die Laufzeit. */
  kredit?: number;
  kreditKosten?: number;
};

const umbauMarktCache = new WeakMap<GameState, Player[]>();

/** Freie Spieler fuer die Umbau-Rechnung, gleichmaessig ueber die Preise auf hoechstens UMBAU_MARKT_MAX ausgeduennt. */
function umbauMarkt(gameState: GameState, gegeben: Player[] | null): Player[] {
  if (!gegeben) {
    const cached = umbauMarktCache.get(gameState);
    if (cached) return cached;
  }
  let pool = gegeben;
  if (!pool) {
    const imKader = new Set((gameState.rosters ?? []).map((entry) => entry.playerId));
    pool = (gameState.players ?? []).filter(
      (player) =>
        !imKader.has(player.id) &&
        (player.marketValue ?? 0) > 0 &&
        !isPlayerTransferBuyBlocked({ gameState, playerId: player.id, teamId: null }),
    );
  }
  const sortiert = [...pool].filter((player) => (player.marketValue ?? 0) > 0).sort((a, b) => (a.marketValue ?? 0) - (b.marketValue ?? 0));
  const schritt = Math.max(1, Math.ceil(sortiert.length / UMBAU_MARKT_MAX));
  const markt = sortiert.filter((_, index) => index % schritt === 0);
  if (!gegeben) umbauMarktCache.set(gameState, markt);
  return markt;
}

/** Was der Markt fuer einen Qualitaetspunkt zahlt: Steigung Marktwert ~ Qualitaet ueber den Markt (0,3 bis 10 C, sonst 1). */
function marktPreisJeQualitaetspunkt(markt: Player[], achsen: Record<CoreAxis, number>, gameState: GameState): number {
  const punkte = markt.map((player) => {
    const view = toOrganicPlayerView(player, undefined, undefined, undefined, gameState);
    return [computePlayerQuality(view, achsen), view.marketValue] as const;
  });
  if (punkte.length < 5) return 1;
  const mq = punkte.reduce((a, [q]) => a + q, 0) / punkte.length;
  const mp = punkte.reduce((a, [, p]) => a + p, 0) / punkte.length;
  let kov = 0;
  let varq = 0;
  for (const [q, p] of punkte) {
    kov += (q - mq) * (p - mp);
    varq += (q - mq) ** 2;
  }
  const steigung = varq > 0 ? kov / varq : 1;
  return Number.isFinite(steigung) ? Math.min(10, Math.max(0.3, steigung)) : 1;
}

/**
 * Rechnet den Nachkauf eines Teams mit dem bestehenden Kaufplaner durch (`buildOrganicDraftFrame` + `buildOrganicSquadPlan`):
 * Kader ohne `weg`, Kasse `kasse`, Kandidaten `markt`. Keine zweite Kauflogik — derselbe Planer wie im Fenster.
 */
function simuliereNachkauf(i: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null | undefined;
  weg: Set<string>;
  kasse: number;
  markt: Player[];
  achsen: Record<CoreAxis, number>;
  punktwert: number;
  draftSeed: string | null;
}): UmbauPlan | null {
  try {
    const team = { ...i.team, cash: i.kasse } as Team;
    const gameState: GameState = {
      ...i.gameState,
      teams: i.gameState.teams.map((entry) => (entry.teamId === team.teamId ? { ...entry, cash: i.kasse } : entry)),
      rosters: (i.gameState.rosters ?? []).filter((entry) => !(entry.teamId === team.teamId && i.weg.has(entry.playerId))),
    };
    const spielerNachId = new Map(gameState.players.map((player) => [player.id, player] as const));
    const startingSquad = gameState.rosters
      .filter((entry) => entry.teamId === team.teamId)
      .map((entry) => spielerNachId.get(entry.playerId))
      .filter((player): player is Player => Boolean(player));
    const frame = buildOrganicDraftFrame({ gameState, team, identity: i.identity, startingSquad, candidates: i.markt, draftSeed: i.draftSeed });
    const ergebnis = buildOrganicSquadPlan(frame.planInput);
    const besten = ergebnis.finalSquad
      .map((view) => computePlayerQuality(view, i.achsen))
      .sort((a, b) => b - a)
      .slice(0, 6);
    const staerke = besten.reduce((a, b) => a + b, 0);
    const kasse = ergebnis.finalCash;
    // Vermoegen = Kasse + Kaderwert (Chris’ Liga-Wert): ein Kauf zum Marktwert tauscht Geld gegen einen gleich viel werten Spieler.
    const kaderwert = ergebnis.finalSquad.reduce((summe, view) => summe + Math.max(0, view.kaufPreis ?? view.marketValue), 0);
    return {
      wert: i.punktwert * staerke + kasse + kaderwert - UMBAU_GEHALT_HORIZONT * ergebnis.finalSalaryTotal,
      staerke,
      kasse,
      gehalt: ergebnis.finalSalaryTotal,
      kaeufe: ergebnis.decisions.length,
      abloesen: Math.max(0, frame.planInput.economy.cash - kasse),
      kader: ergebnis.finalSquad.length,
    };
  } catch {
    return null;
  }
}

/**
 * Greedy organic SELL plan for one team (in-season / season-end sell-only path). Mirror of
 * planOrganicDraftForTeam but for shedding: repeatedly scores sellUtility for every still-held roster
 * player, sells the highest-utility one while it clears SELL_THRESHOLD and the roster stays >=
 * ROSTER_MIN, RE-COMPUTING coverage + cash after each sell (so shedding a covered-discipline body
 * raises the need of the remaining ones and eventually stops the loop). A player in an already-covered
 * discipline / with an attractive sale value scores high; a key starter (high ΔStrength loss) scores
 * negative and is kept. PURE: reads nothing from the live save beyond the passed inputs and mutates
 * nothing — the caller applies the returned decisions via the market sell primitive.
 */
export function planOrganicSellsForTeam(input: OrganicSellPlanInput): OrganicSellPlanResult {
  const rosterMinSaison = rosterMinFuer(kaderMinPlusFuer(input.gameState));
  const ctx = buildOrganicPlanContext({
    gameState: input.gameState,
    team: input.team,
    identity: input.identity,
    draftSeed: input.draftSeed ?? null,
  });
  const rosterEntryByPlayerId = new Map(
    (input.gameState.rosters ?? [])
      .filter((entry) => entry.teamId === input.team.teamId)
      .map((entry) => [entry.playerId, entry] as const),
  );
  // SELL views carry NET-including-buyout proceeds: for each held player resolve the open buyout/release
  // clause from its live roster entry (same resolveOpenBuyoutCostForRoster the real sale uses — the
  // laufende Vertragsjahr faellt dort am Spielstand raus, siehe contract-buyout-season-window) so
  // sellUtility scores what the club actually banks.
  /**
   * REST-BUYOUT AUCH IN DER VERKAUFSPRUEFUNG (24.11., Regel-Stempel `restgehalt`, docs/design/verkauf-restgehalt-24-11.md).
   * `sellUtility` rechnete schon mit dem Netto, die Pruefung danach nicht: die „think twice"-Sperre verglich den BRUTTO-Erloes
   * mit dem Marktwert, und Kasse wie Upgrade-Tausch buchten den vollen Marktwert gut. Ein Verkauf mit 15,5 C Erloes und 5,8 C
   * Restgehalt (netto 9,7 C bei 15,6 C Marktwert) galt damit als „kein grosser Abschlag". Mit der Regel zaehlt das Netto.
   */
  const nettoPruefung = wirtschaftsRegel(input.gameState, "restgehalt") === "neu";
  const buyoutByPlayerId = new Map<string, number>();
  const held = input.roster.map((player) => {
    const rosterEntry = rosterEntryByPlayerId.get(player.id) ?? null;
    // ABGABE_AUFLOESUNG (Stempel `abgabeAufloesung`): die Abgabe ohne Kaeufer kostet die Abfindung (halbes Restgehalt, mit Stempel `vertragAufloesen` 80 % von Restsaison und Folgejahren) und bringt nichts. Das steht als Restgehalt in der
    // Abwaegung (Preis 0 aus `schaetzeVerkaufsAngebot`); die alte Nutzen-Runde sieht den Marktwert plus Abfindung als Abzug, ihr Netto liegt dann bei 0.
    const aufloesung = rosterEntry ? marktAbgabeFuer(input.gameState, rosterEntry) : null;
    const openBuyoutCost = aufloesung
      ? aufloesung.abfindung
      : rosterEntry
        ? resolveOpenBuyoutCostForRoster({ rosterEntry, gameState: input.gameState })
        : 0;
    if (openBuyoutCost > 0) buyoutByPlayerId.set(player.id, openBuyoutCost);
    return toOrganicPlayerView(
      player,
      undefined,
      input.purchasePriceByPlayerId?.[player.id],
      aufloesung ? openBuyoutCost + preisWertFuer(input.gameState as never, player) : openBuyoutCost,
      input.gameState,
    );
  });
  // KAUF HALTBAR (Stempel `kaufHaltbar`, Chris 21.12.): zuerst den Kader mit bezahlbaren Spielern bis zum Optimum fuellen, erst danach Upgrades. Ein Team unter Opt tauscht nicht.
  const auffuellenZuerst = () => kaufHaltbarAktivFuer(input.gameState) && held.length < ctx.weights.optTarget;
  // VERKAUF ALS KOSTEN-NUTZEN-ABWAEGUNG (Chris 24.11., Stempel `verkaufSchwellen`, Doku an `verkaufsAbwaegung` in utility.ts):
  // mit Stempel entscheidet je Spieler die Abwaegung in Credits, ob er geht; Restgehalt-Verkauf nur klar ueber dem Marktwert,
  // frisch Verlaengerte nie. Ohne Stempel die alte Nutzen-Runde (`sellUtility` + Schwellen), unveraendert.
  const schwellen = wirtschaftsRegel(input.gameState, "verkaufSchwellen") === "neu";
  // Ohne Stempel: am Saisonende darf der Kader leer werden, sonst haelt der Plan ROSTER_MIN. Mit Stempel gibt es KEINE
  // Kadergroessen-Untergrenze (Chris 24.11., „fuer immer“): die Kadertiefe ist ein Kostenposten der Abwaegung (Belastung), keine Grenze.
  const rosterMin = schwellen || input.allowBelowMin ? 0 : rosterMinSaison;
  const frischVerlaengert = schwellen ? frischVerlaengerteSpieler(input.gameState, input.team.teamId) : new Set<string>();
  // VERTRAGSWERT (Stempel `vertragsPlan`, Chris 25.11., lib/contracts/vertragswert.ts): ersetzt die 0,9-Sperre (s. oben).
  const vertragsPlan = schwellen && vertragsPlanAktiv(input.gameState);
  const aufloesungAktiv = abgabeAufloesungAktivFuer(input.gameState);
  // ABGABE_AUFLOESUNG: kein harter Riegel mehr (Preis 0 liegt immer unter dem Restgehalt); ob sich die Abfindung lohnt, entscheidet die Abwaegung (Erloes = minus Abfindung).
  const restgehaltVerkaufErlaubt = (marketValue: number, preis: number, restgehalt: number): boolean =>
    aufloesungAktiv ? true : vertragsPlan ? !(restgehalt > 0) || preis - restgehalt > 0 : restgehaltVerkaufLohnt({ marketValue, realizedPrice: preis, openBuyout: restgehalt });

  let cash = ctx.cash;
  let salaryTotal = held.reduce((sum, view) => sum + Math.max(0, view.salary), 0);
  const decisions: OrganicSellDecision[] = [];

  // THINK-TWICE floor gate (Part 2): a NON-distressed club prefers to KEEP a surplus body rather than
  // realize a big haircut on a voluntary sale (loss > max(25 % MW, 5 mio)). Distressed clubs (cash < 0)
  // bypass the gate so genuine liquidity/wage-relief fire-sales still fire. Players the gate blocks are
  // parked here and excluded from further selection this run (they are kept, not sold).
  const teamDistressed = isSellerDistressed(input.gameState, input.team.teamId);
  const playerById = new Map(input.roster.map((player) => [player.id, player]));
  const blockedFloorPlayerIds = new Set<string>();

  const buildState = (): OrganicTeamState => {
    const disciplineNeeds = computeDisciplineNeeds(held, ctx.identityAxisWeights, ctx.disciplines);
    const needAxisWeights = deriveNeedAxisWeights(disciplineNeeds);
    const forecast = projectCashFlow({
      cash,
      salaryTotal,
      expectedPrize: input.forecast?.expectedPrize ?? 0,
      sponsorIncome: input.forecast?.sponsorIncome ?? 0,
      facilityNet: input.forecast?.facilityNet ?? 0,
      netTransfer: input.forecast?.netTransfer ?? 0,
      cashBuffer: ctx.cashBuffer,
    });
    return {
      cash,
      cashBuffer: ctx.cashBuffer,
      salaryTotal,
      rosterSize: held.length,
      boardRisk: ctx.boardRisk,
      forecast,
      weights: ctx.weights,
      disciplineNeeds,
      needAxisWeights,
      identityAxisWeights: ctx.identityAxisWeights,
    };
  };

  // Floor is ROSTER_MIN in-season, 0 at season end (allowBelowMin). Only players clearing
  // SELL_THRESHOLD are shed, highest-sellUtility first — keepers (negative sellUtility) never sell.
  let kernRang: Map<string, number> | null = null;
  const kernFaktor = new Map<string, number | null>();
  const bestimmeKern = (state: OrganicTeamState): Map<string, number> =>
    new Map(
      wirtschaftsRegel(input.gameState, "kernschutz") === "neu"
        ? [...held]
            .sort((a, b) => computePlayerQuality(b, state.needAxisWeights) - computePlayerQuality(a, state.needAxisWeights))
            .slice(0, KERNSCHUTZ_ANZAHL)
            .map((view, index) => [view.playerId, index] as const)
        : [],
    );
  const loreMarkt = loreMarktAktiv(input.gameState);
  if (schwellen) {
    /**
     * KOSTEN-NUTZEN-RUNDE (Stempel `verkaufSchwellen`, Chris 24.11.: „es ist immer Kosten-Nutzen-Verhaeltnis. Wenn du jetzt einen
     * Top-Spieler weghaust, musst du den Slot ja auch erstmal fuellen … Klar, wenn das Angebot so unverschaemt gut ist, dass du
     * richtig viel Kohle damit machst, dann lohnt sich das auch.“). Je Schritt wird fuer jeden gehaltenen Spieler die Abwaegung
     * (`verkaufsAbwaegung`) mit dem AKTUELLEN Kader gerechnet — Preis mit dem Kaderdruck des kleineren Kaders, Staerke mit der
     * aktuellen Disziplin-Abdeckung, Tiefenkosten mit der aktuellen Groesse — und der Spieler mit dem groessten Vorteil geht, solange
     * der Vorteil positiv ist. Keine Hoechstzahl, keine Untergrenze: wer viele gute Angebote hat, verkauft viele und kauft im Fenster
     * nach; wer nur maessige hat, behaelt. Kernschutz, Restgehalt netto und „frisch verlaengert“ gelten weiter.
     */
    const bedarf = mittlererSpieltagsBedarf(input.gameState);
    const angebotCache = new Map<string, { preis: number | null; leistungsFaktor: number }>();
    const angebot = (view: OrganicPlayerView, kaderNachher: number) => {
      const key = `${view.playerId}:${kaderNachher}`;
      let wert = angebotCache.get(key);
      if (!wert) {
        wert = schaetzeVerkaufsAngebot(
          input.gameState,
          input.team.teamId,
          playerById.get(view.playerId) ?? null,
          rosterEntryByPlayerId.get(view.playerId) ?? null,
          kaderNachher,
        );
        angebotCache.set(key, wert);
      }
      return wert;
    };
    let referenzMedian: number | null = null;
    // TEAM-BLICK (Chris 25.11.): die Runde fuehrt ihre Buchbilanz (Σ Erloes − MW) und den Liquiditaetsdruck mit.
    let buchBilanz = 0;
    const liquiditaetsDruck = (kasse: number, gehalt: number): number => {
      const ziel = Math.max(ctx.cashBuffer, KNAPP_GEHALT_ANTEIL * gehalt);
      return ziel > 0 ? Math.min(1, Math.max(0, (ziel - kasse) / ziel)) : 0;
    };
    let staerkeAchsen: Record<"pow" | "spe" | "men" | "soc", number> | null = null;
    // W je Spieler (Stempel `vertragsPlan`): mit dem festen Staerke-Bezug des Plans einmal gerechnet.
    const vertragswertCache = new Map<string, number | null>();
    const vertragswertFuer = (view: OrganicPlayerView, leistungsFaktor: number, staerkeVerhaeltnis: number): number | null => {
      if (!vertragsPlan) return null;
      if (!vertragswertCache.has(view.playerId)) {
        const player = playerById.get(view.playerId) ?? null;
        const rosterEntry = rosterEntryByPlayerId.get(view.playerId) ?? null;
        let wert: number | null = null;
        if (player && rosterEntry) {
          try {
            wert = laufenderVertragswert({
              gameState: input.gameState,
              teamId: input.team.teamId,
              player,
              rosterEntry,
              leistungsFaktor,
              staerkeVerhaeltnis,
            }).wert;
          } catch {
            wert = null;
          }
        }
        vertragswertCache.set(view.playerId, wert);
      }
      return vertragswertCache.get(view.playerId) ?? null;
    };
    while (held.length > 0) {
      const state = buildState();
      if (kernRang == null) kernRang = bestimmeKern(state);
      // Staerke im Team = Qualitaet nach den Achsen, die DIESES Team braucht (Disziplin-Bedarf des aktuellen Kaders), gegen den Median
      // des Kaders zu Beginn des Plans. Der Bezug bleibt fest: ein Abgang macht die Uebrigen nicht schwaecher oder staerker, nur die
      // Tiefenkosten und der Kaderdruck im Preis steigen — so bremst der Kader sich ueber Kosten, nicht ueber eine Groesse.
      const staerke = new Map(held.map((view) => [view.playerId, computePlayerQuality(view, state.needAxisWeights)] as const));
      if (referenzMedian == null) {
        const sortiert = [...staerke.values()].sort((a, b) => a - b);
        referenzMedian = sortiert.length > 0 ? Math.max(1e-6, sortiert[Math.floor((sortiert.length - 1) / 2)]!) : 1;
        staerkeAchsen = state.needAxisWeights;
      }
      const finanznot = teamDistressed || state.cash < ctx.cashBuffer;
      const druck = finanznot ? 1 : liquiditaetsDruck(state.cash, state.salaryTotal);
      let best: OrganicPlayerView | null = null;
      let bestAbwaegung: VerkaufsAbwaegung | null = null;
      for (const view of held) {
        if (frischVerlaengert.has(view.playerId)) continue; // gerade verlaengert: kein Verkauf mit dem Restgehalt des neuen Vertrags
        if (!(view.marketValue > 0)) continue;
        const { preis, leistungsFaktor } = angebot(view, Math.max(0, held.length - 1));
        if (preis == null) continue; // ohne Preis kein Angebot
        const rang = kernRang.get(view.playerId);
        if (rang != null && !finanznot && !kernAngebotGenuegt(rang, preis / view.marketValue)) continue; // Kernschutz
        const restgehalt = buyoutByPlayerId.get(view.playerId) ?? 0;
        if (!restgehaltVerkaufErlaubt(view.marketValue, preis, restgehalt)) continue;
        const staerkeVerhaeltnis = (staerke.get(view.playerId) ?? 0) / referenzMedian;
        const abwaegung = verkaufsAbwaegung({
          marktwert: view.marketValue,
          preis,
          restgehalt,
          gehalt: view.salary,
          leistungsFaktor,
          staerkeVerhaeltnis,
          kaderVorher: held.length,
          spieltagsBedarf: bedarf,
          finanznot,
          liquiditaetsDruck: druck,
          buchBilanz,
          wWin: ctx.weights.wWin,
          wProfit: ctx.weights.wProfit,
          zufall: input.draftSeed ? draftUnit(`${input.draftSeed}:${view.playerId}:abwaegung`) : 0.5,
          vertragswert: vertragswertFuer(view, leistungsFaktor, staerkeVerhaeltnis),
        });
        // LORE-MARKT (Stempel `kiLoreMarkt`): wer zur Geschichte des Teams passt, bleibt eher, wer nicht passt, geht eher. Weiche
        // Verschiebung in C (hoechstens 9 % des Marktwerts); Preis, Erloes und Staerke-Rechnung bleiben, wie sie sind.
        const loreSpieler = loreMarkt ? playerById.get(view.playerId) : undefined;
        const lorePassung = loreSpieler ? loreMarktPassung(input.gameState, input.team.teamId, loreSpieler) : 0;
        const loreAnpassung = lorePassung !== 0 ? loreVerkaufsAnpassung(lorePassung, view.marketValue) : 0;
        const a = loreAnpassung !== 0 ? { ...abwaegung, vorteil: abwaegung.vorteil + loreAnpassung, lore: loreAnpassung } : abwaegung;
        if (!bestAbwaegung || a.vorteil > bestAbwaegung.vorteil) {
          best = view;
          bestAbwaegung = a;
        }
      }
      if (!best || !bestAbwaegung || bestAbwaegung.vorteil <= 0) break;
      const verkaufterKernRang = kernRang.get(best.playerId);
      if (verkaufterKernRang != null && process.env.OLY_KERN_VERKAUF_LOG === "1") {
        KERN_VERKAUF_LOG.push({ teamId: input.team.teamId, playerId: best.playerId, rang: verkaufterKernRang + 1, faktor: bestAbwaegung.erloes / best.marketValue, grund: finanznot ? "finanznot" : "gutes_angebot" });
      }
      held.splice(held.indexOf(best), 1);
      cash += aufloesungAktiv ? bestAbwaegung.erloes : Math.max(0, bestAbwaegung.erloes);
      salaryTotal = Math.max(0, salaryTotal - Math.max(0, best.salary));
      // Buchbilanz: mit Vertragswert der Preis gegen den Marktwert (das Restgehalt faellt beim Halten genauso an), sonst das Netto.
      buchBilanz += (bestAbwaegung.vertragswert != null ? bestAbwaegung.erloes + (buyoutByPlayerId.get(best.playerId) ?? 0) : bestAbwaegung.erloes) - best.marketValue;
      // Grund fuer Protokoll und Messung: entscheidet die Liquiditaet (knapp bei Kasse) oder der Bilanz-Ausgleich, steht das da.
      const a = bestAbwaegung;
      const abgangsGrund: OrganicSellDecision["abgangsGrund"] =
        a.liquiditaet > 0 && a.vorteil - a.liquiditaet <= 0
          ? "cash_verkauf"
          : a.ausgleich > 0 && a.vorteil - a.ausgleich <= 0
            ? "ausgleich"
            : (a.lore ?? 0) > 0 && a.vorteil - (a.lore ?? 0) <= 0
              ? "lore"
              : "kosten_nutzen";
      decisions.push({ playerId: best.playerId, step: decisions.length, utility: a.vorteil, abgangsGrund, abwaegung: a });
    }

    /**
     * UMBAU-PLAENE (Team-Blick, Chris 25.11.: „vllt sollte ich dann doch meinen starken teuren player verkaufen wenn der n gutes
     * Angebot hat … um 2 mittlere zu holen“). Nach den Einzelabgaengen rechnet das Team fuer seine teuersten Spieler mit einem
     * Angebot ueber dem Marktwert den ganzen Plan durch: VERKAUF + NACHKAUF mit dem bestehenden Kaufplaner (`buildOrganicDraftFrame`
     * + `buildOrganicSquadPlan`, echte Marktangebote) gegen HALTEN + NACHKAUF. Bewertet wird der Kader danach: Staerke der besten 6
     * (in C ueber den Marktpreis eines Qualitaetspunkts), Kasse und Kaderwert nach den Kaeufen, ein Jahr Gehalt, Risiko auf die Abloesen. Der beste
     * Plan mit Gewinn wird genommen, danach neu bewertet; hoechstens `UMBAU_MAX_RUNDEN` Runden, je Runde `UMBAU_KANDIDATEN`
     * Kandidaten (rechnerisch beherrschbar). Ohne Markt (Tests, leerer Pool) entfaellt die Stufe.
     */
    /** Restgehalt ohne die erste offene Rate: was das haltende Team nach dem Ein-Jahres-Horizont der Plaene noch zahlt. */
    const restJenseitsEinesJahres = (playerId: string, restgehalt: number): number => {
      const entry = rosterEntryByPlayerId.get(playerId);
      if (!entry || !(restgehalt > 0)) return 0;
      const ersteRate = Math.max(0, entry.salary ?? 0);
      return Math.max(0, restgehalt - ersteRate);
    };
    // Selbst aufgeloeste Vertraege sind nur fuer dieses Team gesperrt, deshalb erst hier (der Marktpool ist je Spielstand gemerkt).
    const markt = umbauMarkt(input.gameState, input.marktKandidaten ?? null).filter(
      (player) => getSoldPlayerSeasonBan({ gameState: input.gameState, playerId: player.id, teamId: input.team.teamId })?.nurFuerTeamId !== input.team.teamId,
    );
    if (markt.length > 0 && staerkeAchsen && held.length > 1 && !auffuellenZuerst()) {
      const achsen = staerkeAchsen;
      const punktwert = marktPreisJeQualitaetspunkt(markt, achsen, input.gameState);
      const verkauftBisher = () => new Set(decisions.map((d) => d.playerId));
      const simuliere = (ohne: string | null, kasse: number) =>
        simuliereNachkauf({
          gameState: input.gameState,
          team: input.team,
          identity: input.identity,
          weg: new Set([...verkauftBisher(), ...(ohne ? [ohne] : [])]),
          kasse,
          markt,
          achsen,
          punktwert,
          draftSeed: input.draftSeed ?? null,
        });
      for (let runde = 0; runde < UMBAU_MAX_RUNDEN && held.length > 1; runde++) {
        const state = buildState();
        const finanznot = teamDistressed || state.cash < ctx.cashBuffer;
        const mwSortiert = held.map((v) => v.marketValue).sort((x, y) => x - y);
        const mwMedian = mwSortiert[Math.floor((mwSortiert.length - 1) / 2)] ?? 0;
        const kandidaten = held
          .filter((view) => !frischVerlaengert.has(view.playerId) && view.marketValue > 0 && view.marketValue >= UMBAU_TEUER_FAKTOR * mwMedian)
          .map((view) => {
            const { preis } = angebot(view, Math.max(0, held.length - 1));
            return { view, preis, restgehalt: buyoutByPlayerId.get(view.playerId) ?? 0 };
          })
          .filter((k) => k.preis != null && k.preis >= k.view.marketValue) // nur ein gutes Angebot (ueber dem Marktwert)
          // Kernspieler: der Umbau-Plan rechnet den Ersatz mit echten Marktangeboten durch — das ist die begruendete Ausnahme vom Kernschutz
          // (Chris 25.11.: „meinen starken teuren player verkaufen wenn der n gutes angebot hat“), verlangt aber ein klar gutes Angebot.
          .filter((k) => finanznot || !kernRang?.has(k.view.playerId) || (k.preis as number) >= UMBAU_KERN_ANGEBOT * k.view.marketValue)
          .filter((k) => restgehaltVerkaufErlaubt(k.view.marketValue, k.preis as number, k.restgehalt))
          .sort((x, y) => y.view.marketValue - x.view.marketValue)
          .slice(0, UMBAU_KANDIDATEN);
        if (kandidaten.length === 0) break;
        const halten = simuliere(null, state.cash);
        if (!halten) break;
        let bester: { view: OrganicPlayerView; erloes: number; gewinn: number; plan: UmbauPlan } | null = null;
        for (const k of kandidaten) {
          const erloes = (k.preis as number) - k.restgehalt;
          const plan = simuliere(k.view.playerId, state.cash + erloes);
          if (!plan) continue;
          const ausgleich = buchBilanz < 0 ? VERKAUFS_ABWAEGUNG.AUSGLEICH * Math.min(-buchBilanz, Math.max(0, erloes - k.view.marketValue)) : 0;
          const risiko = UMBAU_RISIKO * plan.abloesen + VERKAUFS_ABWAEGUNG.WECHSEL_GEHALT * k.view.salary;
          // Keine Doppelzaehlung (Stempel `vertragsPlan`): die Plaene rechnen ein Jahr Gehalt; das Restgehalt jenseits davon zahlt das
          // haltende Team spaeter genauso — es steht beim Verkauf im Netto und wird hier zurueckgerechnet.
          const gewinn = plan.wert - halten.wert - risiko + ausgleich + (vertragsPlan ? restJenseitsEinesJahres(k.view.playerId, k.restgehalt) : 0);
          if (gewinn > 0 && (!bester || gewinn > bester.gewinn)) bester = { view: k.view, erloes, gewinn, plan: { ...plan, haltenWert: halten.wert, haltenStaerke: halten.staerke, haltenKaeufe: halten.kaeufe } };
        }
        if (!bester) break;
        held.splice(held.indexOf(bester.view), 1);
        cash += aufloesungAktiv ? bester.erloes : Math.max(0, bester.erloes);
        salaryTotal = Math.max(0, salaryTotal - Math.max(0, bester.view.salary));
        buchBilanz += bester.erloes - bester.view.marketValue;
        decisions.push({ playerId: bester.view.playerId, step: decisions.length, utility: bester.gewinn, abgangsGrund: "umbau", umbau: bester.plan });
      }

      /**
       * QUALITAETSTAUSCH MIT RISIKO-KREDIT (PM 25.11. nach Chris: „wenn kein geld da ist aber es die lage vom team verbessert hängt das
       * auch bisschen von der risikobereitschaft des teams ab“). Ein risikobereites Team rechnet einen dritten Plan: den schwaechsten
       * Spieler abgeben und mit Erloes + Kredit nachkaufen (derselbe Kaufplaner). Genommen wird er nur, wenn er (1) mehr wert ist als
       * Halten UND als derselbe Tausch ohne Kredit — Kredit und Zinsen als Schuld abgezogen —, und (2) die Staerke der besten 6 klar
       * steigt (Gewinn in C groesser als die Zinskosten). Den Kredit selbst nimmt das Team im Fenster ueber den Risiko-Kredit auf.
       */
      const tauschKandidat = held
        .filter((view) => !frischVerlaengert.has(view.playerId) && view.marketValue > 0 && !kernRang?.has(view.playerId))
        .map((view) => ({ view, q: computePlayerQuality(view, achsen) }))
        .sort((x, y) => x.q - y.q)[0];
      const kreditWunsch = quantilMarktwert(markt, TAUSCH_KREDIT_MARKTQUANTIL);
      const rahmen = tauschKandidat && held.length > 1 ? risikoKreditRahmen(input.gameState, input.team.teamId, kreditWunsch) : null;
      if (tauschKandidat && rahmen) {
        const { preis } = angebot(tauschKandidat.view, Math.max(0, held.length - 1));
        const restgehalt = buyoutByPlayerId.get(tauschKandidat.view.playerId) ?? 0;
        if (preis != null && restgehaltVerkaufErlaubt(tauschKandidat.view.marketValue, preis, restgehalt)) {
          const state = buildState();
          const erloes = preis - restgehalt;
          const halten = simuliere(null, state.cash);
          const ohne = simuliere(tauschKandidat.view.playerId, state.cash + erloes);
          const mit = simuliere(tauschKandidat.view.playerId, state.cash + erloes + rahmen.betrag);
          if (halten && ohne && mit) {
            const risiko = UMBAU_RISIKO * mit.abloesen + VERKAUFS_ABWAEGUNG.WECHSEL_GEHALT * tauschKandidat.view.salary;
            const restKorrektur = vertragsPlan ? restJenseitsEinesJahres(tauschKandidat.view.playerId, restgehalt) : 0;
            const wertMit = mit.wert - rahmen.betrag - rahmen.kosten - risiko + restKorrektur;
            const staerkeGewinn = punktwert * (mit.staerke - halten.staerke);
            if (wertMit > halten.wert && wertMit > ohne.wert + restKorrektur && staerkeGewinn > rahmen.kosten) {
              held.splice(held.indexOf(tauschKandidat.view), 1);
              cash += aufloesungAktiv ? erloes : Math.max(0, erloes);
              salaryTotal = Math.max(0, salaryTotal - Math.max(0, tauschKandidat.view.salary));
              buchBilanz += erloes - tauschKandidat.view.marketValue;
              decisions.push({
                playerId: tauschKandidat.view.playerId,
                step: decisions.length,
                utility: wertMit - halten.wert,
                abgangsGrund: "tausch_kredit",
                umbau: { ...mit, haltenWert: halten.wert, haltenStaerke: halten.staerke, haltenKaeufe: halten.kaeufe, kredit: rahmen.betrag, kreditKosten: rahmen.kosten },
              });
            }
          }
        }
      }
    }
  }
  while (!schwellen && held.length > rosterMin) {
    const state = buildState();
    // Kernschutz (Befund 3): einmal je Plan aus dem Kader zu Beginn bestimmt; faellt weg, sobald das Team in Finanznot ist.
    if (kernRang == null) kernRang = bestimmeKern(state);
    const finanznot = teamDistressed || state.cash < ctx.cashBuffer;
    const angebotFaktor = (view: OrganicPlayerView): number | null => {
      if (!kernFaktor.has(view.playerId)) {
        const realized = estimateRealizedSellPrice(
          input.gameState,
          input.team.teamId,
          playerById.get(view.playerId) ?? null,
          rosterEntryByPlayerId.get(view.playerId) ?? null,
          Math.max(0, held.length - 1),
        );
        kernFaktor.set(view.playerId, realized != null && view.marketValue > 0 ? realized / view.marketValue : null);
      }
      return kernFaktor.get(view.playerId) ?? null;
    };
    const kernGesperrt = (view: OrganicPlayerView): boolean => {
      const rang = kernRang!.get(view.playerId);
      if (rang == null || finanznot) return false;
      const faktor = angebotFaktor(view);
      return !kernAngebotGenuegt(rang, faktor);
    };
    let best: OrganicPlayerView | null = null;
    let bestUtility = -Infinity;
    for (const view of held) {
      if (blockedFloorPlayerIds.has(view.playerId)) continue; // kept by the think-twice floor gate
      if (frischVerlaengert.has(view.playerId)) continue; // gerade verlaengert: kein Verkauf mit dem Restgehalt des neuen Vertrags
      if (kernRang.has(view.playerId) && kernGesperrt(view)) continue; // Kernschutz (gutes Angebot oder Finanznot heben ihn auf)
      const jitter =
        input.draftSeed && ORGANIC_SELL_JITTER > 0
          ? ORGANIC_SELL_JITTER * (draftUnit(`${input.draftSeed}:${view.playerId}`) - 0.5)
          : 0;
      const utility = sellUtility(view, state) + jitter;
      if (utility > bestUtility) {
        bestUtility = utility;
        best = view;
      }
    }
    // OPT-AWARE surplus shedding: while still ABOVE the team's own optTarget, use the relaxed
    // OPT_SURPLUS_SELL_THRESHOLD so weak/redundant surplus goes even if it wouldn't clear a normal
    // profit sell — this is what stops e.g. an elite_curator sitting at 11 with opt 8 from hoarding
    // cash instead of shedding down to its lean core. Once at/below opt this reverts to the normal
    // (stricter) SELL_THRESHOLD, so profit/coverage sells still work as before but nothing sheds BELOW
    // opt on this pressure — refilling below opt is the buy side's job, not this loop's.
    const threshold = held.length > ctx.weights.optTarget ? OPT_SURPLUS_SELL_THRESHOLD : SELL_THRESHOLD;
    if (!best || bestUtility <= threshold) break;

    // THINK-TWICE gate: for a non-distressed (voluntary) club, skip this sale when the market would only
    // pay a big haircut (loss > max(25 % MW, 5 mio)) — prefer to keep the body. Park it as blocked and
    // reconsider the rest of the roster (the loop re-scans excluding blocked players until none qualify).
    // Distressed clubs bypass this entirely so liquidity/wage-relief sells still clear.
    if (!teamDistressed) {
      const realized = estimateRealizedSellPrice(
        input.gameState,
        input.team.teamId,
        playerById.get(best.playerId) ?? null,
        rosterEntryByPlayerId.get(best.playerId) ?? null,
        Math.max(0, held.length - 1),
      );
      const pruefErloes = realized != null && nettoPruefung ? realized - (buyoutByPlayerId.get(best.playerId) ?? 0) : realized;
      if (pruefErloes != null && isBigHaircut(best.marketValue, pruefErloes)) {
        blockedFloorPlayerIds.add(best.playerId);
        continue;
      }
    }

    const verkaufterKernRang = kernRang.get(best.playerId);
    if (verkaufterKernRang != null && process.env.OLY_KERN_VERKAUF_LOG === "1") {
      KERN_VERKAUF_LOG.push({ teamId: input.team.teamId, playerId: best.playerId, rang: verkaufterKernRang + 1, faktor: kernFaktor.get(best.playerId) ?? null, grund: finanznot ? "finanznot" : "gutes_angebot" });
    }
    held.splice(held.indexOf(best), 1);
    cash += Math.max(0, nettoPruefung ? best.netSaleProceeds ?? best.marketValue : best.marketValue);
    salaryTotal = Math.max(0, salaryTotal - Math.max(0, best.salary));
    decisions.push({ playerId: best.playerId, step: decisions.length, utility: bestUtility });
  }

  // WEAK-TEAM UPGRADE SWAP (see UPGRADE_SWAP docs above). Season-end only (allowBelowMin) so the freed slot
  // is safely refilled in preseason. A cash-rich hoarder at/below its own opt sheds its least-valuable keeper
  // to open a slot for a real upgrade the preseason buy funds from the hoarded cash — converting banked cash
  // into market value and lifting the bottom of the table (Schere fix). Strong clubs (low cash/MW) never trip
  // the gate, so this only touches the stagnating weak clubs it is meant to.
  if (input.allowBelowMin && isWeakTeamUpgradeSwapEnabled() && !auffuellenZuerst()) {
    const teamMw = held.reduce((sum, view) => sum + Math.max(0, view.marketValue), 0);
    const cashToMw = teamMw > 0 ? cash / teamMw : 0;
    let swapsRemaining =
      cashToMw >= UPGRADE_SWAP_CASH_TO_MW_STRONG ? 2 : cashToMw >= UPGRADE_SWAP_CASH_TO_MW ? 1 : 0;
    // The hoarders that stagnate are typically SMALL clubs sitting at optTarget ≈ ROSTER_MIN (8) — the opt
    // floor. A `> ROSTER_MIN` guard would exclude exactly them, so the swap would never fire for the teams
    // it targets. Season-end explicitly permits shedding below ROSTER_MIN (the preseason buy + min-fill
    // topup restore hardMin), so the swap may dip below min TRANSIENTLY: the freed slot is refilled with a
    // better body next preseason. Keep a small absolute transient floor so it can't strip a club to nothing.
    const transientFloor = Math.max(1, rosterMinSaison - 2);
    while (swapsRemaining > 0 && held.length > transientFloor && held.length <= ctx.weights.optTarget) {
      const state = buildState();
      // Least-valuable keeper = highest sellUtility remaining. The loop above already shed everything above
      // the keep line, so this is the body whose removal costs the least strength — the right one to upgrade.
      let weakest: OrganicPlayerView | null = null;
      let weakestUtility = -Infinity;
      for (const view of held) {
        if (kernRang?.has(view.playerId) && !(teamDistressed || state.cash < ctx.cashBuffer)) continue; // Kernschutz (Befund 3): Upgrade-Tausch nie ueber Kernspieler
        if (frischVerlaengert.has(view.playerId)) continue; // gerade verlaengert (Stempel `verkaufSchwellen`)
        if (schwellen && (buyoutByPlayerId.get(view.playerId) ?? 0) > 0) continue; // Upgrade-Tausch nie mit Restgehalt (Stempel `verkaufSchwellen`)
        const utility = sellUtility(view, state);
        if (utility > weakestUtility) {
          weakestUtility = utility;
          weakest = view;
        }
      }
      if (!weakest) break;
      // Only swap when the hoarded cash can fund a MEANINGFUL upgrade over the shed body: after banking the
      // sale proceeds and holding the solvency buffer, the free budget must clear an uplift over the sold MW.
      const proceeds = Math.max(0, nettoPruefung ? weakest.netSaleProceeds ?? weakest.marketValue : weakest.marketValue);
      const replacementBudget = cash + proceeds - ctx.cashBuffer;
      if (replacementBudget < weakest.marketValue * UPGRADE_SWAP_UPLIFT + UPGRADE_SWAP_MIN_HEADROOM) break;
      held.splice(held.indexOf(weakest), 1);
      cash += proceeds;
      salaryTotal = Math.max(0, salaryTotal - Math.max(0, weakest.salary));
      decisions.push({
        playerId: weakest.playerId,
        step: decisions.length,
        utility: weakestUtility,
        reason: "upgrade_churn",
        ...(schwellen ? { abgangsGrund: "upgrade_churn" as const } : {}),
      });
      swapsRemaining -= 1;
    }
  }

  return {
    decisions,
    finalCash: cash,
    finalRosterSize: held.length,
    optTarget: ctx.weights.optTarget,
  };
}

/**
 * Season-end RENEWAL contract length (seasons, ∈ [1,5]) for one team, from its identity + GM bias —
 * the gameState-facing wrapper around the pure `resolveRenewalContractLength`. Used by the organic
 * season-end renew→sell cycle to decide how long a kept player's renewed contract runs (short for a
 * flexible trader, long for a stable/high-harmony club).
 */
export function resolveOrganicRenewalContractLength(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null | undefined;
}): number {
  return resolveRenewalContractLength(
    buildOrganicIdentityInput(input.identity, kaderPlusFuer(input.gameState), kaderMinExtraFuer(input.gameState)),
    resolveGmBias(input.gameState, input.team.teamId),
  );
}
