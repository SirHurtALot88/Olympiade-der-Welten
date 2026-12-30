import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { vertrauenAktuellAktivFuer } from "@/lib/resolve/vertrauen-aktuell";
import { sommerUrteilVon } from "@/lib/finance/sommer-urteil-lesen";
import { bauePoolZiel, sponsorVertragOhneZiel, waehleZielPool, zielPoolKeyVon, zielPoolLage, zielPoolPasst, ZIEL_POOL_KEYS, type ZielPoolKey } from "@/lib/board/ziel-pool";
import { vorstandZielPoolFuer } from "@/lib/resolve/vorstand-ziel-pool";
import { sponsorZielTauschFuer } from "@/lib/resolve/sponsor-ziel-tausch";
import { gemerkt, gemerktJe, mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { startZielFuer, type StartZielTeam } from "@/lib/board/start-ziele-stand";
import { ZIEL_VERTRAUEN, erwartungsVertrauen } from "@/lib/board/ziel-vertrauen";
import { investitionAnteilWirksam } from "@/lib/finance/vorstand-budgetfreigabe";
import { aufAbsteigerPlaetze, rahmenErwartung } from "@/lib/resolve/erwartungsrang-aufsteiger";
import { ereignisVertrauenPunkte } from "@/lib/ereignisse/buch";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { gueltigeWirtschaftsRegeln, toepfeAbSaison1, wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import { startVertrauenNeutralFuer } from "@/lib/resolve/start-vertrauen";
import type {
  AlleAufEineKarteRecord,
  GamePhase,
  GameState,
  Team,
  TeamBoardConfidenceRecord,
  TeamIdentity,
  TeamSeasonObjectiveCategory,
  TeamSeasonObjectiveRecord,
  TeamSeasonObjectiveStatus,
  VorstandBudgetZustand,
  TeamStrategyProfile,
} from "@/lib/data/olyDataTypes";
import { ppSkalaUmrechnung } from "@/lib/resolve/pp-skala";
import { istTransferBilanzZiel, transferBilanzZielEntwurf } from "@/lib/board/transfer-bilanz-ziel";
import {
  bereichDesZiels,
  baueGespraechZusageZiele,
  baueLieblingsspielerZiel,
  baueVertragslaufzeitZiel,
  ersterWiderspruch,
  GESPRAECH_VERTRAUEN_ID,
  GESPRAECH_ZIEL_HOCH_ID,
  kaderUnterSoll,
  type ZielKontext,
} from "@/lib/board/vorstand-ziele-erweitert";
import { sponsorAnkerFuer } from "@/lib/resolve/sponsor-regel";
import { wendeLatteAn } from "@/lib/board/ziel-latte";
import { ligaGroesseVon, ersetzendeKarte, vereinbarteZielVerschiebung } from "@/lib/finance/vereinbartes-ziel";
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";
import { buildTeamSeasonOverviewRows, type TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import { getTeamDevelopmentTendency } from "@/lib/foundation/team-development-tendency";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { getPrimaryTeamRivalry } from "@/lib/rivalries/team-rivalries";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { istAbgeschaltetesScheinZiel, istSponsorPlatzhalterZiel } from "@/lib/sponsors/sponsor-platzhalter-ziel";
import {
  beschreibeSonderziel,
  evaluateSponsorImprovementObjective,
  evaluateSponsorRankObjective,
} from "@/lib/sponsor/sponsor-objective-evaluator";
import { buildLeagueMarketBrackets, classifyMarketBracket } from "@/lib/ai/market-pick-engine/market-brackets";
import {
  BOARD_V2_CALIBRATION,
  BOARD_V2_CAPTAIN,
  BOARD_V2_COMPOSITION,
  BOARD_V2_DISPOSITION,
  BOARD_V2_MEDALS,
  BOARD_V2_NET_TRANSFER,
  BOARD_V2_SLATE,
  isBoardObjectivesV2Enabled,
} from "@/lib/board/board-objectives-config";
import { selectTeamCaptain } from "@/lib/morale/player-demands-service";
import { kapitaensVorstandsDaempfung } from "@/lib/morale/kapitaens-binde";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { buildSeasonFormCardBonusByTeamId } from "@/lib/foundation/season-form-card-bonus";
import {
  buildLeagueMetricStanding,
  capProvisionalObjectiveStatus,
  isCashDistress,
  resolveLeagueRankTarget,
  statusForLeagueRank,
} from "@/lib/board/board-objective-league-calibration";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { rangAnzahlAnteilig, rangRaumDesTeams, rangSchwelleOben, rangSchwelleUnten } from "@/lib/season/rang-schwelle";

export type TeamObjectiveAiBias = {
  teamId: string;
  pressure: number;
  transferAggression: number;
  buyAggression: number;
  sellAggression: number;
  budgetConservatism: number;
  facilityPriority: number;
  developmentPriority: number;
  moralePriority: number;
  rosterUrgency: number;
  axisPriorities: Partial<Record<AxisKey, number>>;
  warnings: string[];
};

export type TeamObjectiveOverview = {
  seasonId: string;
  objectives: TeamSeasonObjectiveRecord[];
  boardConfidence: Record<string, TeamBoardConfidenceRecord>;
  aiBiasByTeamId: Record<string, TeamObjectiveAiBias>;
  warnings: string[];
};

export type TeamSeasonObjectiveSettlementRow = {
  teamId: string;
  teamName: string;
  objectiveId: string;
  label: string;
  category: TeamSeasonObjectiveCategory;
  status: TeamSeasonObjectiveStatus;
  cashDelta: number;
  boardConfidenceDelta: number;
  visibleResult: "plus" | "minus" | "neutral";
  reason: string;
  /** Zielwert des Ziels (beim Lieblingsspieler die Spieler-Id), nur für die Anzeige. */
  targetValue?: unknown;
};

export type TeamSeasonObjectiveSettlement = {
  seasonId: string;
  rows: TeamSeasonObjectiveSettlementRow[];
  byTeamId: Record<
    string,
    {
      teamId: string;
      teamName: string;
      completed: number;
      failed: number;
      atRisk: number;
      open: number;
      cashDelta: number;
      boardConfidenceDelta: number;
      resultLabel: string;
    }
  >;
  totals: {
    cashDelta: number;
    boardConfidenceDelta: number;
    completed: number;
    failed: number;
  };
};

type ObjectiveDraft = {
  objectiveId: string;
  category: TeamSeasonObjectiveCategory;
  label: string;
  detail?: string | null;
  actionHint?: string | null;
  targetValue: number | string | boolean | null;
  currentValue: number | string | boolean | null;
  status: TeamSeasonObjectiveStatus;
  rewardCash?: number;
  penaltyCash?: number;
  boardConfidenceDelta?: number;
  source?: string;
  vorstandRang?: number;
  /**
   * Das Ziel wird gegen eine Rangmarke gewertet (Liga-Rang, Achsen-Rang, Disziplin-Rang eines
   * Spielers). Der Vorstand stellt pro Saison nur EIN verbindliches Rang-Ziel — jedes weitere im
   * Slate wird in der Vergabe zum optionalen Zusatzziel herabgestuft (siehe
   * `demoteExtraRankTargets`).
   */
  rankTarget?: boolean;
  /** In der Vergabe zum Zusatzziel herabgestuft: bringt Bonus, kostet aber nichts. */
  optional?: boolean;
  /**
   * Der angezeigte Wert ist eine HOCHRECHNUNG, kein Ergebnis: das Ziel hängt an Cash, und die
   * Einnahmen der Saison (Sponsor, Apron, Gebäude) sind noch nicht gebucht. Solange das gilt, kann
   * das Ziel nicht „verfehlt" sein — siehe `capProvisionalObjectiveStatus`.
   */
  provisional?: boolean;
  /** Laufzeit in Saisons (Office 21.11); fehlt = nur diese Saison. */
  laufzeit?: { vonSaisonNr: number; bisSaisonNr: number };
  /** Bei der Vergabe verworfenes Ziel, das dieses ersetzt (Widerspruchspruefung). */
  ersetzt?: { label: string; weil: string };
};

type AxisKey = "pow" | "spe" | "men" | "soc";

const DEFAULT_BOARD_RATING = 5;
const TEAM_OBJECTIVE_OVERVIEW_CACHE = new WeakMap<GameState, TeamObjectiveOverview>();
const TEAM_OBJECTIVE_AI_BIAS_CACHE = new WeakMap<GameState, Record<string, TeamObjectiveAiBias>>();

const AXIS_OBJECTIVE_META: Record<
  AxisKey,
  {
    label: string;
    fullLabel: string;
    rowKey: keyof Pick<TeamManagementSnapshotRow, "ppsPow" | "ppsSpe" | "ppsMen" | "ppsSoc">;
    identityKey: keyof Pick<TeamIdentity, "pow" | "spe" | "men" | "soc">;
    profileKey: keyof Pick<TeamStrategyProfile, "powBias" | "speBias" | "menBias" | "socBias">;
  }
> = {
  pow: { label: "POW", fullLabel: "Power", rowKey: "ppsPow", identityKey: "pow", profileKey: "powBias" },
  spe: { label: "SPE", fullLabel: "Speed", rowKey: "ppsSpe", identityKey: "spe", profileKey: "speBias" },
  men: { label: "MEN", fullLabel: "Mental", rowKey: "ppsMen", identityKey: "men", profileKey: "menBias" },
  soc: { label: "SOC", fullLabel: "Social", rowKey: "ppsSoc", identityKey: "soc", profileKey: "socBias" },
};

function roundValue(value: number, digits = 2) {
  return Number(value.toFixed(digits));
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function normalizeBoardConfidence(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) return DEFAULT_BOARD_RATING;
  if (value > 10) return clamp(value / 10, 1, 10);
  return clamp(value, 1, 10);
}

function statusForRank(rank: number | null, targetRank: number) {
  if (rank == null) return "open" satisfies TeamSeasonObjectiveStatus;
  if (rank <= targetRank) return "completed" satisfies TeamSeasonObjectiveStatus;
  if (rank <= targetRank + 4) return "at_risk" satisfies TeamSeasonObjectiveStatus;
  return "failed" satisfies TeamSeasonObjectiveStatus;
}

function statusForMin(value: number | null, target: number) {
  if (value == null) return "open" satisfies TeamSeasonObjectiveStatus;
  if (value >= target) return "completed" satisfies TeamSeasonObjectiveStatus;
  if (value >= target * 0.85) return "at_risk" satisfies TeamSeasonObjectiveStatus;
  return "failed" satisfies TeamSeasonObjectiveStatus;
}

function getTeamObjectiveToken(team: Team) {
  return `${team.teamId} ${team.shortCode ?? ""} ${team.name}`.toLowerCase();
}

function getAxisRows(rowsByTeamId: Map<string, TeamManagementSnapshotRow>, axis: AxisKey) {
  const rowKey = AXIS_OBJECTIVE_META[axis].rowKey;
  return [...rowsByTeamId.values()]
    .map((row) => ({ teamId: row.teamId, value: Number(row[rowKey] ?? 0) }))
    .sort((left, right) => right.value - left.value);
}

export const START_BEREICH_ZIEL_SOURCE = "start_ziel_bereich";

function getAxisRank(input: {
  teamId: string;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  axis: AxisKey;
}) {
  const rows = getAxisRows(input.rowsByTeamId, input.axis);
  if (!rows.some((row) => row.value > 0)) {
    return { rank: null as number | null, teamCount: rows.length, value: null as number | null };
  }
  const index = rows.findIndex((row) => row.teamId === input.teamId);
  if (index < 0) return { rank: null as number | null, teamCount: rows.length, value: null as number | null };
  return { rank: index + 1, teamCount: rows.length, value: rows[index]?.value ?? null };
}

function getAxisBias(input: {
  axis: AxisKey;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
}) {
  const meta = AXIS_OBJECTIVE_META[input.axis];
  return Number(input.profile?.[meta.profileKey] ?? input.identity?.[meta.identityKey] ?? 0);
}

function getPrimaryAxis(input: { team: Team; identity: TeamIdentity | null; profile: TeamStrategyProfile | null }) {
  const teamToken = getTeamObjectiveToken(input.team);
  if (teamToken.includes("giants") || teamToken.includes("t-g")) return "pow" satisfies AxisKey;
  if (teamToken.includes("wizards") || teamToken.includes("w-w")) return "men" satisfies AxisKey;

  return (Object.keys(AXIS_OBJECTIVE_META) as AxisKey[])
    .map((axis) => ({ axis, bias: getAxisBias({ axis, identity: input.identity, profile: input.profile }) }))
    .sort((left, right) => right.bias - left.bias)[0]?.axis ?? "pow";
}

function statusForMax(value: number | null, target: number) {
  if (value == null) return "open" satisfies TeamSeasonObjectiveStatus;
  if (value <= target) return "completed" satisfies TeamSeasonObjectiveStatus;
  if (value <= target * 1.15) return "at_risk" satisfies TeamSeasonObjectiveStatus;
  return "failed" satisfies TeamSeasonObjectiveStatus;
}

// Einmal angelegt: je Aufruf einen Formatter zu bauen kostet bei hunderten Zielen spürbar.
const EINE_NACHKOMMASTELLE = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function formatObjectiveMoney(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  // Immer eine Nachkommastelle (sonst steht 73,7 als „74“), echtes Minuszeichen.
  return EINE_NACHKOMMASTELLE.format(value).replace("-", "−");
}

function formatObjectivePercent(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${EINE_NACHKOMMASTELLE.format(value)} %`;
}

function getRelativeMetricRank(input: {
  teamId: string;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  metric: keyof Pick<TeamManagementSnapshotRow, "ppsTotal" | "marketValueTotal" | "salaryTotal" | "cash">;
}) {
  const ranked = [...input.rowsByTeamId.values()]
    .map((row) => ({
      teamId: row.teamId,
      value: Number(row[input.metric] ?? Number.NEGATIVE_INFINITY),
    }))
    .sort((left, right) => right.value - left.value);
  const index = ranked.findIndex((entry) => entry.teamId === input.teamId);
  return {
    rank: index >= 0 ? index + 1 : ranked.length,
    teamCount: ranked.length,
  };
}

/**
 * Sind die EINNAHMEN dieser Saison schon auf den Konten?
 *
 * Sponsor, Apron und Gebäude werden am Saisonende in einem Rutsch gebucht
 * (`cash-prize-apply-service.ts` schreibt dabei seinen `cashPrizeApplyLog`). Vorher zeigt jeder
 * Cash-Stand nur die Ausgabenseite einer Saison, und jedes Ziel, das an Cash hängt, wertet gegen
 * eine Zahl, die es am Ende so nicht mehr gibt. Genau dieser Log ist deshalb der Schalter zwischen
 * „Hochrechnung" und „steht fest".
 *
 * Bewusst NICHT über die Spielphase entschieden: die Phase sagt, wo der Spieler in der Kette steht,
 * nicht, ob gebucht wurde — und im Live-Save von Chris war beides schon einmal auseinandergelaufen.
 */
function hasSeasonIncomeBeenBooked(gameState: GameState): boolean {
  return (gameState.seasonState.cashPrizeApplyLogs ?? []).some((log) => log.seasonId === gameState.season.id);
}

/**
 * Gehaltsquote eines Teams: `Gehalt / (Cash + Gehalt)`. `null`, wenn eine der beiden Größen fehlt.
 *
 * Als ABSOLUTE Marke ist diese Zahl unbrauchbar (siehe Kopfkommentar in
 * `board-objective-league-calibration.ts`): Cash fällt über die ganze Saison und wird erst am Ende
 * wieder aufgefüllt. Als LIGA-VERGLEICH trägt sie, weil alle Teams denselben Kalender haben.
 */
function getSalaryRatio(row: TeamManagementSnapshotRow): number | null {
  const salaryTotal = row.salaryTotal ?? 0;
  const cash = row.cash ?? null;
  if (salaryTotal <= 0 || cash == null) return null;
  return salaryTotal / Math.max(1, cash + salaryTotal);
}

/** Ligavergleich der Gehaltsquote. Eine Rechnung für die Buchung und für den Rang, den der Server dem Browser mitgibt. */
function gehaltsquoteStand(input: { gameState?: GameState | null; teamId: string; rowsByTeamId: Map<string, TeamManagementSnapshotRow> }) {
  return buildLeagueMetricStanding({
    teamId: input.teamId,
    values: [...resolveLeagueScopedRows(input).values()].map((row) => ({ teamId: row.teamId, value: getSalaryRatio(row) })),
    direction: "lower_is_better",
  });
}

/** Ligavergleich der Kasse (Cashpuffer-Ziel). */
function cashPufferStand(input: { gameState?: GameState | null; teamId: string; rowsByTeamId: Map<string, TeamManagementSnapshotRow> }) {
  return buildLeagueMetricStanding({
    teamId: input.teamId,
    values: [...resolveLeagueScopedRows(input).values()].map((row) => ({ teamId: row.teamId, value: row.cash ?? null })),
    direction: "higher_is_better",
  });
}

/**
 * NEBEL-KASSE: Der Browser bekommt fremde Kassen nur als Stufe und kann die Ligaränge, die an ihnen hängen, nicht richtig rechnen
 * (am 22.12. „Rang 11, gefährdet“ statt 9 und auf Kurs). Der Server rechnet sie hier auf den exakten Kassen und gibt nur den Rang
 * des eigenen Teams mit (`gameState.nebelKasse.raenge`), nie einen fremden Wert.
 */
export function exakteKassenZielRaenge(gameState: GameState, teamIds: string[]): Record<string, { gehaltsquote: number | null; cashPuffer: number | null }> {
  const rowsByTeamId = new Map(buildTeamSeasonOverviewRows({ gameState }).map((row) => [row.teamId, row] as const));
  return Object.fromEntries(
    teamIds.map((teamId) => [
      teamId,
      { gehaltsquote: gehaltsquoteStand({ gameState, teamId, rowsByTeamId }).rank, cashPuffer: cashPufferStand({ gameState, teamId, rowsByTeamId }).rank },
    ]),
  );
}

function buildSalaryPressureObjective(input: {
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  /** Fuer den Ligavergleich: nur die eigene Liga zaehlt (Rang 1 von 16, nicht von 32). */
  gameState?: GameState | null;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  /** `false` = die Einnahmen der Saison sind noch nicht gebucht, der Wert ist eine Hochrechnung. */
  settled: boolean;
}): ObjectiveDraft {
  // Anspruch des Vorstands auf Finanzdisziplin. Dieselbe Skala, die auch Cashpuffer und
  // Transferdeckel benutzen — ein sparsamer Vorstand ist auf allen drei Feldern sparsam.
  const demand = input.profile?.bias.cashPriority ?? input.identity?.finances ?? 5;
  const roh = gehaltsquoteStand({ gameState: input.gameState, teamId: input.row.teamId, rowsByTeamId: input.rowsByTeamId });
  // Im Browser gilt der Rang des Servers (exakte Kassen).
  const standing = { ...roh, rank: input.gameState?.nebelKasse?.raenge?.[input.row.teamId]?.gehaltsquote ?? roh.rank };
  const target = resolveLeagueRankTarget({ teamCount: standing.teamCount, demand });
  const rawStatus = statusForLeagueRank({ rank: standing.rank, targetRank: target.targetRank, teamCount: standing.teamCount });
  const salaryTotal = input.row.salaryTotal ?? 0;
  const cash = input.row.cash ?? null;
  // Ein Konto im Minus ist eine Tatsache, kein Zwischenstand — siehe `isCashDistress`. Es sticht den
  // Liga-Vergleich und nimmt dem Ziel den Hochrechnungs-Vorbehalt.
  const cashDistress = isCashDistress(cash);
  const provisional = !input.settled && !cashDistress;
  const status = cashDistress ? ("failed" satisfies TeamSeasonObjectiveStatus) : provisional ? capProvisionalObjectiveStatus(rawStatus) : rawStatus;

  const currentPercent = standing.value == null ? null : roundValue(standing.value * 100, 1);
  const medianPercent = standing.median == null ? null : roundValue(standing.median * 100, 1);

  const leagueDetail =
    standing.rank == null
      ? "Formel: Gehalt / (Cash + Gehalt), verglichen mit der Liga. Es fehlen Cash- oder Gehaltsdaten."
      : `Formel: Gehalt / (Cash + Gehalt), verglichen mit der Liga. Aktuell ${formatObjectivePercent(currentPercent)} bei ` +
        `${formatObjectiveMoney(salaryTotal)} Gehalt und ${formatObjectiveMoney(cash)} Cash — Rang ${standing.rank} von ` +
        `${standing.teamCount}, Ligamedian ${formatObjectivePercent(medianPercent)}. Gefordert ist ein Platz ${target.bandPhrase} ` +
        `(Rang ${target.targetRank} oder besser).` +
        (provisional
          ? " Hochrechnung: Sponsor, Apron und Gebäude werden erst am Saisonende gebucht, bis dahin fällt Cash bei allen Teams."
          : "");

  return {
    objectiveId: "finance-salary-ratio",
    category: "finance",
    // Das Label nennt die EINHEIT der beiden Zahlen darunter ("Ligarang"), damit „Ist 29 · Ziel 18"
    // auf der Zielkarte nicht wie eine Prozent- oder Geldangabe gelesen wird.
    label: `Gehaltsquote: Ligarang ${target.bandPhrase}`,
    detail: cashDistress
      ? `Das Konto steht bei ${formatObjectiveMoney(cash)} und damit im Minus. Der Ligavergleich der Gehaltsquote ` +
        `ist dann zweitrangig — der Vorstand erwartet zuerst ein gedecktes Konto. ${leagueDetail}`
      : leagueDetail,
    actionHint: cashDistress
      ? "Zuerst das Konto decken: Verkäufe vorziehen oder Gehalt abbauen, bevor der Vorstand über die Quote redet."
      : standing.rank != null && standing.rank > target.targetRank
        ? `Du liegst ${standing.rank - target.targetRank} Plätze hinter der Marke: teure Spieler verkaufen, auslaufende Verträge günstiger verlängern oder nur Spieler mit starkem MW/Gehalt-Ratio kaufen.`
        : "Erfüllt. Weiter auf günstige Verlängerungen und gute MW/Gehalt-Ratios achten.",
    // Rang als ZAHL, nicht als Satz: der Analytics-Raum bildet daraus den Abstand zur Marke
    // ("noch 11 Plaetze"), und der ist bei einer Rangskala richtungsfrei und immer richtig. Als Text
    // ("Rang 29 (95,5%)") war die Groesse fuer ihn nicht auswertbar.
    targetValue: target.targetRank,
    currentValue: standing.rank,
    status,
    // Malus nur, wenn das Ziel wirklich verfehlt ist — vor der Abrechnung nur bei gedecktem Konto
    // ausgeschlossen, denn ein Minus bleibt ein Minus.
    penaltyCash: status === "failed" ? 4 : undefined,
    boardConfidenceDelta: status === "completed" ? ZIEL_VERTRAUEN["finance-salary-ratio"].erfuellt : status === "failed" ? ZIEL_VERTRAUEN["finance-salary-ratio"].verfehlt : status === "at_risk" ? ZIEL_VERTRAUEN["finance-salary-ratio"].knapp : 0,
    provisional,
    source: "roster_salary_active_cash",
  };
}

function getCurrentSeasonMatchdayResults(gameState: GameState) {
  return (gameState.seasonState.matchdayResults ?? []).filter((entry) => entry.seasonId === gameState.season.id);
}

function getCurrentSeasonMatchdayResultIds(gameState: GameState) {
  return new Set(getCurrentSeasonMatchdayResults(gameState).map((entry) => entry.id));
}

/** Noch kein gewerteter Spieltag in dieser Saison: Zwischenstände sagen dann nichts, also meldet die Anzeige kein Ziel als gefährdet. */
export function vorDemErstenSpieltag(gameState: GameState) {
  return !getCurrentSeasonMatchdayResults(gameState).some((entry) => entry.status !== "superseded" && entry.status !== "voided");
}

export function getRemainingMatchdays(gameState: GameState) {
  const playedMatchdayIds = new Set(getCurrentSeasonMatchdayResults(gameState).map((entry) => entry.matchdayId).filter(Boolean));
  const scheduledMatchdays = gameState.season.matchdayIds?.length ?? 0;
  return Math.max(0, scheduledMatchdays - playedMatchdayIds.size);
}

function statusForSeasonCount(input: { current: number; target: number; remaining: number; played: number; total: number }) {
  if (input.current >= input.target) return "completed" satisfies TeamSeasonObjectiveStatus;
  if (input.remaining === 0 || input.current + input.remaining < input.target) return "failed" satisfies TeamSeasonObjectiveStatus;
  if (input.current + input.remaining === input.target) return "at_risk" satisfies TeamSeasonObjectiveStatus;
  if (input.total > 0 && input.played >= Math.ceil(input.total * 0.6) && input.current < input.target) {
    return "at_risk" satisfies TeamSeasonObjectiveStatus;
  }
  return "open" satisfies TeamSeasonObjectiveStatus;
}

function getTeamMatchdayMedalSummary(gameState: GameState, teamId: string) {
  const resultIds = getCurrentSeasonMatchdayResultIds(gameState);
  const scoresByResultId = new Map<string, Map<string, number>>();
  for (const result of gameState.seasonState.disciplineResults ?? []) {
    if (!resultIds.has(result.matchdayResultId)) continue;
    const teamScores = scoresByResultId.get(result.matchdayResultId) ?? new Map<string, number>();
    teamScores.set(result.teamId, (teamScores.get(result.teamId) ?? 0) + (result.totalScore ?? 0));
    scoresByResultId.set(result.matchdayResultId, teamScores);
  }

  let medals = 0;
  let gold = 0;
  let silver = 0;
  let bronze = 0;
  let bestRank: number | null = null;
  for (const teamScores of scoresByResultId.values()) {
    const ranked = [...teamScores.entries()].sort((left, right) => right[1] - left[1]);
    let previousScore: number | null = null;
    let currentRank = 0;
    ranked.forEach(([rankedTeamId, score], index) => {
      if (previousScore == null || score < previousScore) {
        currentRank = index + 1;
        previousScore = score;
      }
      if (rankedTeamId !== teamId) return;
      bestRank = bestRank == null ? currentRank : Math.min(bestRank, currentRank);
      if (currentRank <= 3) medals += 1;
      if (currentRank === 1) gold += 1;
      if (currentRank === 2) silver += 1;
      if (currentRank === 3) bronze += 1;
    });
  }

  return {
    medals,
    gold,
    silver,
    bronze,
    bestRank,
    matchdaysWithScores: scoresByResultId.size,
  };
}

/** Die Leistungszeilen eines Teams, in ihrer Reihenfolge; im Merker-Block einmal nach Team sortiert statt je Team alles durchsucht. */
function leistungenVon(gameState: GameState, teamId: string) {
  const alle = gameState.seasonState.playerDisciplinePerformances ?? [];
  const jeTeam = gemerkt("leistungen-je-team", alle, () => {
    const karte = new Map<string, typeof alle>();
    for (const entry of alle) {
      const liste = karte.get(entry.teamId);
      if (liste) liste.push(entry);
      else karte.set(entry.teamId, [entry]);
    }
    return karte;
  });
  return jeTeam.get(teamId) ?? [];
}

function getPlayerPeakSummary(gameState: GameState, teamId: string) {
  const rosterIds = new Set(getRosterPlayerIds(gameState, teamId));
  const resultIds = getCurrentSeasonMatchdayResultIds(gameState);
  const top20ByPlayer = new Map<string, number>();
  const top50ByPlayer = new Map<string, number>();
  let top20Count = 0;
  let top50Count = 0;
  let bestRank: number | null = null;

  for (const entry of leistungenVon(gameState, teamId)) {
    if (!rosterIds.has(entry.playerId)) continue;
    if (resultIds.size > 0 && !resultIds.has(entry.matchdayResultId)) continue;
    if (!Number.isFinite(entry.rankInDiscipline)) continue;

    bestRank = bestRank == null ? entry.rankInDiscipline : Math.min(bestRank, entry.rankInDiscipline);
    if (entry.rankInDiscipline <= 20) {
      top20Count += 1;
      top20ByPlayer.set(entry.playerId, (top20ByPlayer.get(entry.playerId) ?? 0) + 1);
    }
    if (entry.rankInDiscipline <= 50) {
      top50Count += 1;
      top50ByPlayer.set(entry.playerId, (top50ByPlayer.get(entry.playerId) ?? 0) + 1);
    }
  }

  return {
    bestRank,
    top20Count,
    top50Count,
    uniqueTop20Players: top20ByPlayer.size,
    uniqueTop50Players: top50ByPlayer.size,
    maxTop20ByPlayer: Math.max(0, ...top20ByPlayer.values()),
    maxTop50ByPlayer: Math.max(0, ...top50ByPlayer.values()),
  };
}

/**
 * Bei aktivem Liga-Split ist der AKTUELLE Rang eines Teams (`row.rank`, siehe
 * `team-management-overview.ts`) liga-lokal: 1..LEAGUE_SIZE innerhalb der eigenen Liga, nicht
 * 1..TEAM_COUNT_TOTAL über beide Ligen. Der ERWARTETE Rang aus der Kaderstärke muss dieselbe Skala
 * teilen, sonst hat jedes Liga-2-Team automatisch einen erwarteten Rang von 17..32, unterschreitet
 * seinen ligalokalen Rang 1..16 aber IMMER — unabhängig von echter Leistung (gemessen: pauschal
 * +12 Confidence/Bonus bei allen 16 Liga-2-Teams, siehe CLAUDE.md).
 *
 * Ohne Liga-Split (Legacy-Saves, Manager Mode — `gameState` fehlt, oder `isLeagueSplitActive`
 * liefert `false`) bleibt die Vergleichsbasis unverändert ALLE Teams in `rowsByTeamId`: diese
 * Funktion gibt dann exakt `rowsByTeamId` zurück, kein neues Objekt.
 */
function resolveLeagueScopedRows(input: {
  gameState?: GameState | null;
  teamId: string;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
}): Map<string, TeamManagementSnapshotRow> {
  if (!input.gameState || !isLeagueSplitActive(input.gameState)) return input.rowsByTeamId;
  const tier = getLeagueOf(input.gameState, input.teamId);
  if (!tier) return input.rowsByTeamId;
  const scoped = new Map<string, TeamManagementSnapshotRow>();
  for (const [teamId, row] of input.rowsByTeamId) {
    if (getLeagueOf(input.gameState, teamId) === tier) scoped.set(teamId, row);
  }
  // Ein leeres Scoping (z.B. Fixtures/Tests, die rowsByTeamId unabhängig von leagueByTeamId bauen)
  // darf die Rechnung nicht auf 0 Teams stellen — dann lieber auf die ungescopte Basis zurückfallen.
  return scoped.size > 0 ? scoped : input.rowsByTeamId;
}

/**
 * Review 22.11. Befund 2: die Erwartung haengt nicht allein an der aktuellen Kaderstaerke. Wer seinen Kader selbst schwaecht, senkte
 * sonst die Latte mit (Platz 16 bei erwartetem Platz 16 = "erfuellt", Vertrauen stieg bei zwei letzten Plaetzen auf 9,8). Der
 * Erwartungsrang ist deshalb der MITTELWERT aus dem Rang nach aktueller Staerke und dem Ligarang der letzten abgeschlossenen
 * Saison (`seasonSnapshots`): der Abbau des Kaders zieht die Erwartung nur zur Haelfte nach, ein Aufsteiger bekommt umgekehrt
 * Rueckenwind. Symmetrisch, damit der Liga-Schnitt der Vertrauensaenderungen nicht kippt. Ohne Vorjahr (Saison 1) oder ohne
 * gameState bleibt der Rang unveraendert. Abschalten: OLY_BOARD_ERWARTUNG_ANKER=0.
 */
function vorjahresRangMischungRoh(gameState: GameState | null | undefined, teamId: string, aktuellerRang: number, teamCount: number): number {
  if (!gameState || wirtschaftsRegel(gameState, "anker") !== "neu") return aktuellerRang;
  // Der Vorjahres-Anteil steht klein im Stempel (Browser und Server lesen dieselbe Zahl; das Archiv `seasonSnapshots` fehlt im Browser).
  const anteil = gueltigeWirtschaftsRegeln(gameState)?.vorjahr?.[teamId];
  if (anteil == null || !Number.isFinite(anteil)) return aktuellerRang;
  const vorjahr = 1 + Math.min(1, Math.max(0, anteil)) * Math.max(0, teamCount - 1);
  return (aktuellerRang + vorjahr) / 2;
}

function vorjahresRangMischung(gameState: GameState | null | undefined, teamId: string, aktuellerRang: number, teamCount: number): number {
  if (!gameState || wirtschaftsRegel(gameState, "anker") !== "neu") return aktuellerRang;
  const anteil = gueltigeWirtschaftsRegeln(gameState)?.vorjahr?.[teamId];
  if (anteil == null || !Number.isFinite(anteil)) return aktuellerRang;
  return clamp(Math.round(vorjahresRangMischungRoh(gameState, teamId, aktuellerRang, teamCount)), 1, Math.max(1, teamCount));
}

/**
 * Auf-/Absteiger-Rahmen (28.11., lib/resolve/erwartungsrang-aufsteiger.ts): Aufsteiger stehen ganz unten, Absteiger ganz oben, die
 * Gebliebenen fuellen die freien Plaetze nach `rohJeTeam`. `null`, wenn der Rahmen in dieser Liga nicht greift.
 */
function rahmenRang(gameState: GameState | null | undefined, teamId: string, rohJeTeam: Record<string, number>, teamCount: number): number | null {
  if (!gameState) return null;
  const r = rahmenErwartung(gameState, teamId, rohJeTeam);
  return r == null ? null : clamp(Math.round(r), 1, Math.max(1, teamCount));
}

/**
 * Where a team's squad strength says it "should" finish in the league, independent of the
 * board's ambition. Used as the baseline that #6 (expectation-rank) and #2a (upset-avoidance)
 * measure against.
 *
 * `gameState` ist optional: nur damit kann bei aktivem Liga-Split die Vergleichsbasis auf die
 * eigene Liga verengt werden (siehe `resolveLeagueScopedRows`). Fehlt es, bleibt das Verhalten
 * unverändert über alle Teams in `rowsByTeamId` — keine Regression für Nicht-Split-Spielstände.
 */
export function computeTeamExpectation(input: {
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  identity: TeamIdentity | null;
  gameState?: GameState | null;
}): { expectedRank: number; strengthPct: number; ambitionMod: number; teamCount: number } {
  const scopedRowsByTeamId = resolveLeagueScopedRows({
    gameState: input.gameState,
    teamId: input.row.teamId,
    rowsByTeamId: input.rowsByTeamId,
  });
  const teamCount = scopedRowsByTeamId.size;
  const ranked = [...scopedRowsByTeamId.values()].sort((left, right) => {
    const ppsDiff = (right.ppsTotal ?? 0) - (left.ppsTotal ?? 0);
    if (ppsDiff !== 0) return ppsDiff;
    return (right.marketValueTotal ?? 0) - (left.marketValueTotal ?? 0);
  });
  const index = ranked.findIndex((row) => row.teamId === input.row.teamId);
  const expectedRankRoh = index >= 0 ? index + 1 : Math.max(1, teamCount);
  // SPONSOR-TOPF (24.11.): nach dem Stichtag gilt der eingefrorene Anker, derselbe, den der Sponsor fuer den Leistungsteil nutzt (ein Anker fuer beide).
  const sponsorAnker = input.gameState ? sponsorAnkerFuer(input.gameState, input.row.teamId) : null;
  let rahmen: number | null = null;
  if (sponsorAnker == null && input.gameState && aufAbsteigerPlaetze(input.gameState)) {
    const roh: Record<string, number> = {};
    ranked.forEach((r, idx) => {
      roh[r.teamId] = vorjahresRangMischungRoh(input.gameState, r.teamId, idx + 1, teamCount);
    });
    rahmen = rahmenRang(input.gameState, input.row.teamId, roh, teamCount);
  }
  const expectedRank =
    sponsorAnker != null
      ? clamp(Math.round(sponsorAnker), 1, Math.max(1, teamCount))
      : rahmen ?? vorjahresRangMischung(input.gameState, input.row.teamId, expectedRankRoh, teamCount);
  const strengthPct = clamp(teamCount > 1 ? (teamCount - expectedRank) / (teamCount - 1) : 1, 0, 1);
  // Normalize identity ambition (1..10, default 5) onto roughly -1..1.
  const ambitionMod = clamp(((input.identity?.ambition ?? 5) - 5) / 5, -1, 1);
  return { expectedRank, strengthPct, ambitionMod, teamCount: Math.max(1, teamCount) };
}

/**
 * Per-matchday, per-team totals for the current season, scoped to a single discipline
 * category (i.e. a single AxisKey). Mirrors getTeamMatchdayMedalSummary's scan/group
 * pattern but sums only disciplines whose category maps to the requested axis.
 */
function getAxisScoresByMatchday(input: {
  gameState: GameState;
  axis: AxisKey;
}): Map<string, Map<string, number>> {
  const disciplineCategoryById = new Map(
    input.gameState.disciplines.map((discipline) => [discipline.id, discipline.category] as const),
  );
  const axisByCategory: Record<string, AxisKey> = {
    power: "pow",
    speed: "spe",
    mental: "men",
    social: "soc",
  };
  const resultIds = getCurrentSeasonMatchdayResultIds(input.gameState);
  const scoresByResultId = new Map<string, Map<string, number>>();
  for (const result of input.gameState.seasonState.disciplineResults ?? []) {
    if (!resultIds.has(result.matchdayResultId)) continue;
    const category = disciplineCategoryById.get(result.disciplineId);
    if (!category || axisByCategory[category] !== input.axis) continue;
    const teamScores = scoresByResultId.get(result.matchdayResultId) ?? new Map<string, number>();
    teamScores.set(result.teamId, (teamScores.get(result.teamId) ?? 0) + (result.totalScore ?? 0));
    scoresByResultId.set(result.matchdayResultId, teamScores);
  }
  return scoresByResultId;
}

// #6 — reward/punish teams for beating (or missing) the finish their squad strength predicts,
// scaled by how ambitious the board is.
export function getExpectationRankObjective(input: {
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  // V2: stärke-kalibrierter Zielrang (getSportTargetV2 mit BOARD_V2_CALIBRATION + Dispositions-
  // Ambition). Überschreibt NUR den Zielrang der gewerteten Slot-1-Sportvorgabe — Belohnung/Strafe
  // und der Confidence-Swing bleiben (rankDelta-basiert) unverändert. Ohne Override (V1, Flag aus)
  // greift weiter das statische identity.ambition-Ziel.
  targetRankOverride?: number | null;
  /** START_ZIELE: die beim Anlegen festgeschriebene Erwartung (statt der heutigen Kaderstärke), sonst verschöbe jeder Draft-Pick die Wertung. */
  erwartungRangOverride?: number | null;
  /** `vorstandEinZiel`: um so viele Plaetze hat die Vereinbarung das Ziel verschoben (positiv = leichter). Die Erwartung wandert mit. */
  verschiebung?: number;
  /** `vorstandEinZiel`: „Alles auf eine Karte“ ist das Saisonziel (eigene Marke und eigener Einsatz statt der Rang-Skala). */
  karte?: AlleAufEineKarteRecord | null;
  // Bei aktivem Liga-Split muss der erwartete Rang (Kaderstärke) ligalokal gebildet werden, damit
  // er mit `row.rank` (ebenfalls ligalokal) vergleichbar ist — siehe `resolveLeagueScopedRows`.
  // Optional, damit bestehende Aufrufer/Tests ohne gameState (Legacy/Manager-Mode) unverändert
  // über alle Teams rechnen.
  gameState?: GameState | null;
}): ObjectiveDraft {
  const berechnet = computeTeamExpectation({
    row: input.row,
    rowsByTeamId: input.rowsByTeamId,
    identity: input.identity,
    gameState: input.gameState,
  });
  const expectation = input.erwartungRangOverride != null ? { ...berechnet, expectedRank: input.erwartungRangOverride } : berechnet;
  const ambition = input.identity?.ambition ?? 5;
  const overachieveGap = Math.max(1, Math.round(1 + ambition / 3));
  const vorstandRang =
    input.targetRankOverride != null
      ? clamp(Math.round(input.targetRankOverride), 1, expectation.teamCount)
      : clamp(expectation.expectedRank - overachieveGap, 1, expectation.teamCount);
  // EIN ZIEL: das Vereinbarte ersetzt das Ziel des Vorstands. Die Vertrauens-Skala wandert mit, das neue Ziel zaehlt wie vorher das alte.
  const karte = input.karte ?? null;
  const targetRank = clamp(karte ? karte.zielRang : vorstandRang + (input.verschiebung ?? 0), 1, expectation.teamCount);
  const verschoben = targetRank - vorstandRang;
  const erwartet = clamp(expectation.expectedRank + verschoben, 1, expectation.teamCount);
  const currentRank = input.row.rank ?? null;
  const status = statusForRank(currentRank, targetRank);

  // Graduated confidence swing: beating expectation by many ranks earns a bigger boost than
  // a strong team barely clearing a low bar. rankDelta > 0 means "finished better than expected".
  const rankDelta = currentRank == null ? 0 : erwartet - currentRank;
  const boardConfidenceDelta = currentRank == null ? 0.1 : erwartungsVertrauen(erwartet, currentRank);
  const rewardCash = currentRank != null && rankDelta > 0 ? clamp(Math.round(2 + rankDelta * 0.8), 0, 12) : undefined;
  const penaltyCash = currentRank != null && rankDelta < 0 ? clamp(Math.round(2 + Math.abs(rankDelta) * 0.6), 0, 10) : undefined;

  if (karte) {
    const geschafft = currentRank != null && currentRank <= targetRank;
    return {
      objectiveId: "expectation-rank",
      category: "sport",
      label: `Alles auf eine Karte: Top ${targetRank}`,
      detail: `${karte.grund} Dieses Ziel ersetzt das bisherige Saisonziel. Trifft das Team es, steigt das Vertrauen; verfehlt es, sinkt es. Keine Geldstrafe.`,
      vorstandRang,
      actionHint: "Das Geld ist ausgegeben: jetzt muss die Mannschaft liefern.",
      targetValue: `Top ${targetRank}`,
      currentValue: currentRank ?? "offen",
      status,
      rewardCash: geschafft ? 3 : undefined,
      boardConfidenceDelta: currentRank == null ? 0 : geschafft ? 0.75 : -1,
      rankTarget: true,
      source: ALLES_KARTE_ZIEL_SOURCE,
    };
  }
  return {
    objectiveId: "expectation-rank",
    category: "sport",
    label: verschoben ? `Vereinbartes Saisonziel (Top ${targetRank})` : `Übertreffe die Erwartung (Top ${targetRank})`,
    detail: verschoben
      ? `Mit dem Vorstand vereinbart: unter die besten ${targetRank}, statt ${vorstandRang}. Das Vertrauen zählt gegen Rang #${erwartet}/${expectation.teamCount}.`
      : `${input.erwartungRangOverride != null ? "Budget und Vereinsprofil erwarten" : "Kaderstärke erwartet"} Rang #${expectation.expectedRank}/${expectation.teamCount}. Ziel: ${
          expectation.expectedRank - targetRank <= 0
            ? `Rang ${targetRank} halten.`
            : `mindestens ${expectation.expectedRank - targetRank} ${expectation.expectedRank - targetRank === 1 ? "Platz" : "Plätze"} besser abschneiden.`
        }`,
    ...(verschoben ? { vorstandRang } : {}),
    actionHint: "Transfers und Aufstellung so priorisieren, dass die Erwartung der Kaderstärke übertroffen wird.",
    targetValue: `Top ${targetRank}`,
    currentValue: currentRank ?? "offen",
    status,
    rewardCash,
    penaltyCash,
    boardConfidenceDelta,
    rankTarget: true,
    source: "team_expectation_rank_model",
  };
}

/** Spieltage, an denen ein schwaecher erwartetes Team vor dem eigenen lag (auch fuer die Zusage am Verhandlungstisch). */
function zaehleBlamagen(
  input: { team: Team; identity: TeamIdentity | null; rowsByTeamId: Map<string, TeamManagementSnapshotRow>; gameState: GameState },
  eigenerErwartungsRang: number,
): number {
  // Erwartungsränge und Spieltagssummen hängen nicht am gefragten Team: im Merker-Block einmal je Stand.
  const expectedRankByTeamId = gemerktJe("erwartungs-raenge", input.gameState, input.rowsByTeamId, () => {
    const raenge = new Map<string, number>();
    for (const row of input.rowsByTeamId.values()) {
      raenge.set(row.teamId, computeTeamExpectation({ row, rowsByTeamId: input.rowsByTeamId, identity: null, gameState: input.gameState }).expectedRank);
    }
    return raenge;
  });
  const ownExpectedRank = expectedRankByTeamId.get(input.team.teamId) ?? eigenerErwartungsRang;

  const rangfolgen = gemerkt("spieltags-rangfolgen", input.gameState, () => {
    const resultIds = getCurrentSeasonMatchdayResultIds(input.gameState);
    const scoresByResultId = new Map<string, Map<string, number>>();
    for (const result of input.gameState.seasonState.disciplineResults ?? []) {
      if (!resultIds.has(result.matchdayResultId)) continue;
      const teamScores = scoresByResultId.get(result.matchdayResultId) ?? new Map<string, number>();
      teamScores.set(result.teamId, (teamScores.get(result.teamId) ?? 0) + (result.totalScore ?? 0));
      scoresByResultId.set(result.matchdayResultId, teamScores);
    }
    return [...scoresByResultId.values()].map((teamScores) => [...teamScores.entries()].sort((left, right) => right[1] - left[1]));
  });

  let upsetCount = 0;
  for (const ranked of rangfolgen) {
    const ownIndex = ranked.findIndex(([teamId]) => teamId === input.team.teamId);
    if (ownIndex < 0) continue;
    for (let i = 0; i < ownIndex; i++) {
      const [otherTeamId] = ranked[i];
      const otherExpectedRank = expectedRankByTeamId.get(otherTeamId) ?? Number.POSITIVE_INFINITY;
      // An "upset": a team our model expected to finish worse than us (higher expectedRank
      // number) still outscored us this matchday.
      if (otherExpectedRank > ownExpectedRank) upsetCount += 1;
    }
  }

  return upsetCount;
}

// #2a — teams strong enough to matter shouldn't shed too many "upset" losses (matchdays where a
// weaker-expectation team outranks them).
export function getUpsetAvoidanceObjective(input: {
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  gameState: GameState;
}): ObjectiveDraft | null {
  const expectation = computeTeamExpectation({
    row: input.row,
    rowsByTeamId: input.rowsByTeamId,
    identity: input.identity,
    gameState: input.gameState,
  });
  const ambition = input.identity?.ambition ?? 5;
  if (expectation.strengthPct < 0.4 && ambition < 6) return null;

  const upsetCount = zaehleBlamagen(input, expectation.expectedRank);

  const cap = Math.max(1, Math.round(3 - expectation.strengthPct * 2));
  const status = statusForMax(upsetCount, cap);

  return {
    objectiveId: "sport-upset-avoidance",
    category: "sport",
    label: `Verliere höchstens ${cap}x gegen schwächere Teams`,
    detail: `Bisher ${upsetCount} Aufholjagden schwächer erwarteter Teams zugelassen.`,
    actionHint: "Aufstellung und Form gegen vermeintlich schwächere Gegner konstant hoch halten.",
    targetValue: `<= ${cap}`,
    currentValue: upsetCount,
    status,
    penaltyCash: status === "failed" ? clamp(Math.round((upsetCount - cap) * 1.5), 1, 8) : undefined,
    boardConfidenceDelta: status === "completed" ? 0.3 : status === "at_risk" ? -0.15 : status === "failed" ? -0.6 : 0,
    source: "matchday_team_score_rank_upset_model",
  };
}

// #2b — a soft ceiling on net transfer spend for teams whose board cares about cash discipline.
export function getTransferSpendCeilingObjective(input: {
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  /** Fuer den Ligavergleich: nur die eigene Liga zaehlt (Rang 1 von 16, nicht von 32). */
  gameState?: GameState | null;
}): ObjectiveDraft | null {
  const cashPriority = input.profile?.bias.cashPriority ?? input.identity?.finances ?? 5;
  if (cashPriority < 7) return null;
  // Saison 1 hat keine Transferbilanz (Chris 18.11.: der Draft ist Kaderaufbau aus dem Startbudget,
  // `transferbilanz-buchung.ts`) — also auch kein Ziel auf Netto-Transferausgaben.
  if (input.row.transferNet == null) return null;

  // GEMESSEN am Live-Save: der feste Deckel stand in Saison 2 bei fünf Teams gegen Netto-Ausgaben
  // von 218 bis 281 Mio — alle fünf „verfehlt". Der bisherige S1-Ausweg („in Saison 1 kauft jedes
  // Team seinen kompletten Kader") griff zu kurz: JEDER Saisonwechsel ist eine Kaufsaison, die Liga
  // verkauft und kauft geschlossen neu. Ein Deckel, der einen ligaweiten Umbau bestraft, misst den
  // Umbau, nicht die Ausgabendisziplin. Also wird gegen die Liga gewertet: wer im Vergleich zu den
  // anderen 31 Teams zurückhaltend eingekauft hat, hat das Ziel erfüllt — auch in einem Sommer, in
  // dem alle viel ausgegeben haben.
  const netSpend = Math.max(0, -(input.row.transferNet ?? 0));
  const standing = buildLeagueMetricStanding({
    teamId: input.row.teamId,
    values: [...resolveLeagueScopedRows({ gameState: input.gameState, teamId: input.row.teamId, rowsByTeamId: input.rowsByTeamId }).values()].map((row) => ({
      teamId: row.teamId,
      value: Math.max(0, -(row.transferNet ?? 0)),
    })),
    direction: "lower_is_better",
  });
  const target = resolveLeagueRankTarget({ teamCount: standing.teamCount, demand: cashPriority });
  const status = statusForLeagueRank({ rank: standing.rank, targetRank: target.targetRank, teamCount: standing.teamCount });

  return {
    objectiveId: "finance-transfer-ceiling",
    category: "finance",
    label: `Netto-Transferausgaben: Ligarang ${target.bandPhrase}`,
    detail:
      standing.rank == null
        ? "Netto-Transferausgaben im Ligavergleich. Es fehlen Transferdaten."
        : `Netto-Transferausgaben im Ligavergleich: ${formatObjectiveMoney(netSpend)} — Rang ${standing.rank} von ` +
          `${standing.teamCount} (sparsamste zuerst), Ligamedian ${formatObjectiveMoney(standing.median)}. ` +
          `Gefordert ist ein Platz ${target.bandPhrase} (Rang ${target.targetRank} oder besser).`,
    actionHint: "Transferausgaben im Rahmen halten: Verkäufe priorisieren, teure Neuzugänge nur bei klarem Mehrwert.",
    targetValue: target.targetRank,
    currentValue: standing.rank,
    status,
    penaltyCash: status === "failed" ? 3 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.25 : status === "at_risk" ? -0.1 : status === "failed" ? -0.4 : 0,
    source: "team_transfer_net_spend_ceiling",
  };
}

// #7 — reward repeatedly finishing #1 on a matchday within the team's own signature axis.
export function getSignatureAxisWinObjective(input: {
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  gameState: GameState;
}): ObjectiveDraft | null {
  const axis = getPrimaryAxis(input);
  const bias = getAxisBias({ axis, identity: input.identity, profile: input.profile });
  const ambition = input.profile?.bias.starPriority ?? input.identity?.ambition ?? 5;
  if (bias < 6 && ambition < 6) return null;

  const scoresByResultId = getAxisScoresByMatchday({ gameState: input.gameState, axis });
  let signatureWins = 0;
  for (const teamScores of scoresByResultId.values()) {
    const ranked = [...teamScores.entries()].sort((left, right) => right[1] - left[1]);
    if (ranked[0]?.[0] === input.team.teamId) signatureWins += 1;
  }

  const remaining = getRemainingMatchdays(input.gameState);
  const played = getCurrentSeasonMatchdayResults(input.gameState).length;
  const total = input.gameState.season.matchdayIds?.length ?? 0;
  const target = Math.max(1, 4 + (ambition >= 8 || bias >= 9 ? 2 : ambition >= 7 || bias >= 8 ? 1 : 0));
  const status = statusForSeasonCount({ current: signatureWins, target, remaining, played, total });
  const meta = AXIS_OBJECTIVE_META[axis];

  return {
    objectiveId: "sport-signature-wins",
    category: "sport",
    label: `Gewinne ${target} Spieltage über deine ${meta.label}-Achse`,
    detail: `Bisher ${signatureWins}/${target} Spieltagssiege in der ${meta.fullLabel}-Wertung.`,
    actionHint: `${meta.label}-Spezialisten und passendes Training priorisieren, um Spieltage in dieser Achse zu dominieren.`,
    targetValue: target,
    currentValue: signatureWins,
    status,
    rewardCash: status === "completed" ? 6 : undefined,
    penaltyCash: status === "failed" ? 2 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.5 : status === "failed" ? -0.4 : status === "at_risk" ? -0.15 : 0,
    source: "matchday_axis_score_rank",
  };
}

export function getSportTarget(input: {
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  /**
   * Optional: mit aktivem Liga-Split werden Staerkerang und alle Rang-Schwellen auf die ECHTE
   * Teamzahl der eigenen Liga umgerechnet (`row.rank` zaehlt pro Liga 1..16). Ohne gameState oder ohne
   * Liga-Split bleibt alles beim 32er-Raum, bit-identisch zu vorher.
   */
  gameState?: GameState | null;
  /** PP-SKALA C2 (18.11.): Verhaeltnis C2/alt der Team-Saisonsumme (`ppSkalaUmrechnung().teamSaison`), sonst 1. */
  ppTeamFaktor?: number;
}) {
  const rangRaum = rangRaumDesTeams(input.gameState, input.team.teamId);
  const oben = (wert32: number) => rangSchwelleOben(wert32, rangRaum);
  const unten = (wert32: number) => rangSchwelleUnten(wert32, rangRaum);
  const anzahl = (wert32: number) => rangAnzahlAnteilig(wert32, rangRaum);
  const staerkeRows = resolveLeagueScopedRows({
    gameState: input.gameState,
    teamId: input.team.teamId,
    rowsByTeamId: input.rowsByTeamId,
  });
  const code = input.team.shortCode;
  const starPriority = input.profile?.bias.starPriority ?? 5;
  const cashPriority = input.profile?.bias.cashPriority ?? input.identity?.finances ?? 5;
  const sellPriority = input.profile?.bias.sellForProfitAggression ?? 5;
  const depthPriority = input.profile?.bias.rosterDepthPreference ?? 5;
  const ambition = input.identity?.ambition ?? 5;
  const currentRank = input.row.rank ?? null;
  const rosterCount = input.row.rosterCount ?? 0;
  const playerMin = input.row.playerMin ?? input.identity?.playerMin ?? 7;
  const playerOpt = input.row.playerOpt ?? input.identity?.playerOpt ?? Math.max(playerMin, 10);
  const rosterReady = rosterCount >= Math.max(playerMin, Math.floor(playerOpt * 0.9));
  const ppsTotal = input.row.ppsTotal ?? 0;
  const marketValueTotal = input.row.marketValueTotal ?? 0;
  // Die feste Schwelle 95 PP stammt aus der alten PP-Skala; in einer C2-Saison wird sie umgerechnet.
  const strengthReady = ppsTotal >= 95 * (input.ppTeamFaktor ?? 1) || marketValueTotal >= Math.max(170, playerOpt * 18);
  const ppsRank = getRelativeMetricRank({
    teamId: input.team.teamId,
    rowsByTeamId: staerkeRows,
    metric: "ppsTotal",
  }).rank;
  const marketValueRank = getRelativeMetricRank({
    teamId: input.team.teamId,
    rowsByTeamId: staerkeRows,
    metric: "marketValueTotal",
  }).rank;
  const compositeStrengthRank = Math.round((ppsRank * 2 + marketValueRank) / 3);
  const bottomThird = compositeStrengthRank >= unten(22);
  const weakMiddle = compositeStrengthRank >= unten(16);
  const topThird = compositeStrengthRank <= oben(10);
  const titleTier = compositeStrengthRank <= oben(6);

  if (currentRank != null) {
    if (currentRank >= unten(29)) return { rank: oben(27), label: `Survival: nicht Bottom ${anzahl(5)}` };
    if (currentRank >= unten(25)) {
      return weakMiddle || !strengthReady
        ? { rank: oben(24), label: `Bottom ${anzahl(8)} vermeiden` }
        : { rank: oben(20), label: `Top-${oben(20)}-Anschluss finden` };
    }
    if (currentRank >= unten(21)) {
      return weakMiddle || !strengthReady
        ? { rank: oben(24), label: "Rebuild ohne Absturz" }
        : { rank: oben(20), label: `Top-${oben(20)}-Anschluss finden` };
    }
    if (currentRank >= unten(17)) {
      return weakMiddle && !strengthReady
        ? { rank: oben(18), label: "Mittelfeldkontakt herstellen" }
        : { rank: oben(16), label: "Mittelfeld erreichen" };
    }
    if (currentRank >= unten(13)) {
      return topThird && strengthReady
        ? { rank: oben(12), label: "Breite Playoff-Zone erreichen" }
        : { rank: oben(16), label: "Mittelfeld erreichen" };
    }
  }

  if (code === "M-M") {
    return currentRank != null && currentRank > oben(6)
      ? { rank: oben(6), label: `Top ${oben(6)} erreichen` }
      : { rank: oben(3), label: `Top ${oben(3)} / Titelkampf erreichen` };
  }
  if (!rosterReady) {
    return rosterCount < playerMin
      ? { rank: oben(24), label: "Kader stabilisieren" }
      : { rank: oben(20), label: "Kaderbreite in Punkte verwandeln" };
  }
  if (bottomThird) {
    return ambition >= 8 && !strengthReady
      ? { rank: oben(20), label: `Top-${oben(20)}-Anschluss finden` }
      : { rank: oben(24), label: "Rebuild ohne Absturz" };
  }
  if (!strengthReady && ambition < 9) {
    return ambition <= 4
      ? { rank: oben(24), label: "Rebuild ohne Absturz" }
      : { rank: oben(18), label: "Mittelfeldkontakt herstellen" };
  }
  if (starPriority >= 8 || ambition >= 8) {
    if (titleTier && strengthReady) return { rank: oben(6), label: `Top ${oben(6)} erreichen` };
    if (topThird && strengthReady) return { rank: oben(10), label: `Top ${oben(10)} angreifen` };
    if (weakMiddle) return { rank: oben(16), label: "Mittelfeld erreichen" };
    return strengthReady ? { rank: oben(12), label: `Top-${oben(12)} Anschluss suchen` } : { rank: oben(16), label: "Mittelfeldkontakt herstellen" };
  }
  if (code === "A-A") return { rank: oben(27), label: `Survival: nicht Bottom ${anzahl(5)}` };
  if (cashPriority >= 9 && ambition <= 6) return { rank: oben(16), label: "Value-Saison ohne Cash-Risiko" };
  if (sellPriority >= 8 && starPriority <= 6) return { rank: oben(18), label: "Positive Bilanz ohne Absturz" };
  if (ambition <= 4) return { rank: oben(20), label: "Rebuild: konkurrenzfaehig bleiben" };
  if (depthPriority >= 8) return { rank: oben(12), label: "Breite Playoff-Zone erreichen" };
  return strengthReady ? { rank: oben(12), label: "Breite Playoff-Zone erreichen" } : { rank: oben(16), label: "Mittelfeld erreichen" };
}

/**
 * Board-Objectives V2 — expected league rank from team strength (composite of PPs + market-value
 * rank), the same signal getSportTarget uses internally, extracted for reuse by the calibrated
 * targets. Lower = stronger (1 = strongest team).
 *
 * `gameState` optional, wie bei `computeTeamExpectation`: bei aktivem Liga-Split wird die
 * Vergleichsbasis auf die eigene Liga verengt (siehe `resolveLeagueScopedRows`), sonst bleibt es
 * unveraendert ueber alle Teams in `rowsByTeamId`.
 */
function resolveExpectedLeagueRank(input: {
  teamId: string;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  gameState?: GameState | null;
}) {
  const scopedRowsByTeamId = resolveLeagueScopedRows({
    gameState: input.gameState,
    teamId: input.teamId,
    rowsByTeamId: input.rowsByTeamId,
  });
  const ppsRank = getRelativeMetricRank({ teamId: input.teamId, rowsByTeamId: scopedRowsByTeamId, metric: "ppsTotal" }).rank;
  const marketValueRank = getRelativeMetricRank({
    teamId: input.teamId,
    rowsByTeamId: scopedRowsByTeamId,
    metric: "marketValueTotal",
  }).rank;
  const rangRoh = Math.round((ppsRank * 2 + marketValueRank) / 3);
  if (input.gameState && aufAbsteigerPlaetze(input.gameState)) {
    const roh: Record<string, number> = {};
    for (const id of scopedRowsByTeamId.keys()) {
      const pr = getRelativeMetricRank({ teamId: id, rowsByTeamId: scopedRowsByTeamId, metric: "ppsTotal" }).rank;
      const mr = getRelativeMetricRank({ teamId: id, rowsByTeamId: scopedRowsByTeamId, metric: "marketValueTotal" }).rank;
      roh[id] = vorjahresRangMischungRoh(input.gameState, id, Math.round((pr * 2 + mr) / 3), scopedRowsByTeamId.size);
    }
    const rahmen = rahmenRang(input.gameState, input.teamId, roh, scopedRowsByTeamId.size);
    if (rahmen != null) return rahmen;
  }
  return vorjahresRangMischung(input.gameState, input.teamId, rangRoh, scopedRowsByTeamId.size);
}

/**
 * Board disposition (Slice 3): ambition + patience that drift with recent results. Derived from
 * identity temperament plus a normalized "last season vs expectation" signal (the carried board
 * value relative to neutral). F1: disappointment (low carried value) lowers patience + ambition;
 * overperformance raises both. Multi-season memory comes for free via the board-value carry.
 */
export function resolveBoardDisposition(input: {
  identity: TeamIdentity | null;
  previousSeasonBoard?: TeamBoardConfidenceRecord | null;
}) {
  const baseAmbition = clamp((input.identity?.ambition ?? 5) / 10, 0, 1);
  const seed = normalizeBoardConfidence(input.identity?.boardConfidence ?? null);
  const basePatience = clamp(0.5 * (seed / 10) + 0.5 * ((input.identity?.harmony ?? 5) / 10), 0.1, 0.95);
  // Performance signal in [-~0.8, +1.0]: previous-season board value above/below neutral.
  const perf =
    input.previousSeasonBoard?.value != null
      ? (input.previousSeasonBoard.value - BOARD_V2_DISPOSITION.neutralValue) / BOARD_V2_DISPOSITION.neutralValue
      : 0;
  const ambition = clamp(
    baseAmbition + perf * BOARD_V2_DISPOSITION.ambitionResponse,
    BOARD_V2_DISPOSITION.ambitionMin,
    BOARD_V2_DISPOSITION.ambitionMax,
  );
  const patience = clamp(
    basePatience + perf * BOARD_V2_DISPOSITION.patienceResponse,
    BOARD_V2_DISPOSITION.patienceMin,
    BOARD_V2_DISPOSITION.patienceMax,
  );
  return { ambition, patience };
}

/**
 * V2 calibrated sport target: targetRank = expectedRank − stretch(ambition). Replaces the hardcoded
 * tier ladder + per-team shortCode special-cases with a strength-relative goal — weak teams get an
 * achievable "hold your ground" target, strong+ambitious teams get a real climb. Organic, no quotas.
 * `ambition01` overrides the identity ambition with the dynamic disposition value when provided.
 *
 * `gameState` optional: bei aktivem Liga-Split muss `leagueSize`/`expectedRank` liga-lokal sein,
 * sonst wird dieser kalibrierte Rang (als `targetRankOverride` nach `getExpectationRankObjective`
 * durchgereicht) auf die ligalokale Skala (1..LEAGUE_SIZE) hochgeklemmt und zieht den Zielrang
 * künstlich auf den letzten Platz der eigenen Liga — exakt der Fehler, den der Liga-Split-Fix in
 * `computeTeamExpectation` sonst wieder einführen würde. Ohne `gameState` (Legacy/Manager-Mode)
 * bleibt das Verhalten unverändert über alle Teams.
 */
export function getSportTargetV2(input: {
  identity: TeamIdentity | null;
  teamId: string;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  ambition01?: number;
  gameState?: GameState | null;
}) {
  const scopedRowsByTeamId = resolveLeagueScopedRows({
    gameState: input.gameState,
    teamId: input.teamId,
    rowsByTeamId: input.rowsByTeamId,
  });
  const leagueSize = Math.max(1, scopedRowsByTeamId.size);
  const expectedRank = clamp(
    resolveExpectedLeagueRank({ teamId: input.teamId, rowsByTeamId: input.rowsByTeamId, gameState: input.gameState }),
    1,
    leagueSize,
  );
  const ambition01 = clamp(input.ambition01 ?? (input.identity?.ambition ?? 5) / 10, 0, 1);
  let maxStretch = BOARD_V2_CALIBRATION.maxStretch;
  if (expectedRank >= rangSchwelleUnten(BOARD_V2_CALIBRATION.bottomDampFromRank, rangRaumDesTeams(input.gameState, input.teamId))) {
    maxStretch *= BOARD_V2_CALIBRATION.bottomDampFactor;
  }
  const stretch = Math.round(BOARD_V2_CALIBRATION.minStretch + (maxStretch - BOARD_V2_CALIBRATION.minStretch) * ambition01);
  const rank = clamp(expectedRank - stretch, 1, leagueSize);
  const label =
    stretch <= 0
      ? `Erwartung bestätigen (~Rang ${rank})`
      : `Rang ${rank} angreifen (Stärke-Erwartung ~${expectedRank})`;
  return { rank, label };
}

/**
 * V2 finance goal (replaces the tautological "cash > 0"): a net transfer-balance target scaled by
 * cash priority + season maturity — a real "run a sustainable transfer economy" objective.
 */
export function getNetTransferBalanceObjective(input: {
  team: Team;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  /** Fuer den Ligavergleich: nur die eigene Liga zaehlt (Rang 1 von 16, nicht von 32). */
  gameState?: GameState | null;
  profile: TeamStrategyProfile | null;
  seasonNum: number;
}): ObjectiveDraft {
  const cashPriority = input.profile?.bias.cashPriority ?? 5;
  if (input.seasonNum <= 1) {
    // DRAFT-SAISON: der komplette Kader wird erst gekauft, die Netto-Transferbilanz ist deshalb per
    // Konstruktion tief negativ (real gemessen: −193.7M gegen einen 8M-Deckel). Weder ein Überschuss-
    // noch ein Ausgaben-Deckel-Ziel ist hier erfüllbar, also tritt an seine Stelle eine Vorgabe, die das
    // Team tatsächlich steuern kann: einen Cash-Puffer über die Saison halten. Ab S2 greift wieder die
    // reguläre Transferbilanz-Vorgabe.
    const reserve = roundValue(
      clamp(
        input.team.budget * BOARD_V2_NET_TRANSFER.draftSeasonCashReserveBudgetFraction,
        BOARD_V2_NET_TRANSFER.draftSeasonCashReserveFloorM,
        BOARD_V2_NET_TRANSFER.draftSeasonCashReserveCapM,
      ),
      1,
    );
    const reserveStatus = statusForMin(input.row.cash ?? null, reserve);
    return {
      objectiveId: "finance-net-transfer-balance",
      category: "finance",
      label: `Cash-Reserve von ${reserve}M halten`,
      detail: `Aufbausaison: der Kader wird komplett eingekauft, deshalb wertet der Vorstand nicht die Transferbilanz, sondern die Liquidität. Aktuell ${roundValue(input.row.cash ?? 0, 1)}M Cash.`,
      actionHint: "Beim Kaderaufbau genug Cash zurückhalten — Gehälter und Nachverpflichtungen laufen die ganze Saison weiter.",
      targetValue: reserve,
      currentValue: roundValue(input.row.cash ?? 0, 1),
      status: reserveStatus,
      rewardCash: reserveStatus === "completed" ? 3 : undefined,
      penaltyCash: reserveStatus === "failed" ? 2 : undefined,
      boardConfidenceDelta: reserveStatus === "completed" ? 0.25 : reserveStatus === "failed" ? -0.35 : -0.1,
      source: "board_v2_net_transfer_balance",
    };
  }
  // AB SAISON 2 gegen die LIGA statt gegen eine feste Zahl.
  //
  // Vorher standen hier zwei feste Marken, und beide sind am Live-Save gescheitert: der
  // Überschuss-Zweig verlangte „Transferbilanz ≥ 1,4M" von einem Team bei −322, der Deckel-Zweig
  // „Transferausgaben unter 8M" von fünf Teams bei 218 bis 340. Der Grund ist derselbe wie beim
  // Gehaltsziel: JEDER Saisonwechsel ist eine Kaufsaison — die Liga verkauft und kauft geschlossen
  // neu. Eine absolute Marke misst dann den Umbau, nicht die Wirtschaftsführung.
  //
  // Der Ligavergleich misst, was das Ziel meinen soll: „führst du deine Transferkasse besser oder
  // schlechter als die anderen?" In einem Sommer, in dem alle viel ausgeben, kann man das immer
  // noch gewinnen — und in einem ruhigen Sommer immer noch verlieren.
  const current = roundValue(input.row.transferNet ?? 0, 1);
  const standing = buildLeagueMetricStanding({
    teamId: input.row.teamId,
    values: [...resolveLeagueScopedRows({ gameState: input.gameState, teamId: input.row.teamId, rowsByTeamId: input.rowsByTeamId }).values()].map((row) => ({ teamId: row.teamId, value: row.transferNet ?? 0 })),
    // Höhere (weniger negative) Netto-Bilanz ist die bessere Wirtschaftsführung.
    direction: "higher_is_better",
  });
  const target = resolveLeagueRankTarget({ teamCount: standing.teamCount, demand: cashPriority });
  const status = statusForLeagueRank({ rank: standing.rank, targetRank: target.targetRank, teamCount: standing.teamCount });

  return {
    objectiveId: "finance-net-transfer-balance",
    category: "finance",
    label: `Transferbilanz: Ligarang ${target.bandPhrase}`,
    detail:
      standing.rank == null
        ? "Netto-Transferbilanz im Ligavergleich. Es fehlen Transferdaten."
        : `Netto-Transferbilanz im Ligavergleich: ${formatObjectiveMoney(current)} — Rang ${standing.rank} von ` +
          `${standing.teamCount}, Ligamedian ${formatObjectiveMoney(standing.median)}. Gefordert ist ` +
          `ein Platz ${target.bandPhrase} (Rang ${target.targetRank} oder besser).`,
    actionHint:
      "Die Bilanz zählt, nicht der Verzicht: Verkäufe zum richtigen Zeitpunkt wiegen teure Neuzugänge auf.",
    targetValue: target.targetRank,
    currentValue: standing.rank,
    status,
    rewardCash: status === "completed" ? 4 : undefined,
    penaltyCash: status === "failed" ? 3 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.4 : status === "failed" ? -0.5 : status === "at_risk" ? -0.15 : 0,
    source: "board_v2_net_transfer_balance",
  };
}

/**
 * V2 roster goal (replaces the trivial "roster >= N"): minimum share of non-reserve players
 * (superstar+star+core+depth via fixed market-value tiers) on the roster, nudged by ambition. This
 * is the organic composition metric — a team is judged on squad *quality mix*, not headcount. No
 * hard tier quotas: it's a share target the AI/human satisfies by buying real core/depth over reserve.
 */
function getRosterQualityCompositionObjective(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null;
}): ObjectiveDraft {
  const brackets = gemerkt("liga-brackets", input.gameState.players, () =>
    buildLeagueMarketBrackets(input.gameState.players.map((player) => player.marketValue ?? player.displayMarketValue ?? null)),
  );
  const rosterPlayerIds = new Set(
    input.gameState.rosters.filter((entry) => entry.teamId === input.team.teamId).map((entry) => entry.playerId),
  );
  const playersById = gemerkt("spieler-je-kennung", input.gameState.players, () => new Map(input.gameState.players.map((player) => [player.id, player] as const)));
  const rosterPlayers = [...rosterPlayerIds].map((id) => playersById.get(id)).filter((player): player is NonNullable<typeof player> => Boolean(player));
  const rosterCount = rosterPlayers.length;
  const nonReserve = rosterPlayers.filter((player) => {
    const tier = classifyMarketBracket(player.marketValue ?? player.displayMarketValue ?? null, brackets);
    return tier !== "Reserve" && tier !== "Backup";
  }).length;
  const currentShare = rosterCount > 0 ? nonReserve / rosterCount : 0;
  const ambition = input.identity?.ambition ?? 5;
  const targetShare = clamp(
    BOARD_V2_COMPOSITION.baseCoreShare + (ambition - 5) * BOARD_V2_COMPOSITION.perAmbitionShare,
    BOARD_V2_COMPOSITION.minCoreShare,
    BOARD_V2_COMPOSITION.maxCoreShare,
  );
  const status = statusForMin(currentShare, targetShare);
  return {
    objectiveId: "roster-quality-composition",
    category: "roster",
    label: `Kaderqualität: ≥ ${Math.round(targetShare * 100)}% Kern/Depth/Star`,
    detail: `Aktuell ${Math.round(currentShare * 100)}% Nicht-Reserve (${nonReserve}/${rosterCount}).`,
    targetValue: roundValue(targetShare, 2),
    currentValue: roundValue(currentShare, 2),
    status,
    boardConfidenceDelta: status === "completed" ? 0.3 : status === "failed" ? -0.6 : status === "at_risk" ? -0.15 : 0,
    source: "board_v2_roster_quality_composition",
  };
}

function getPreferredAxisObjective(input: {
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  row: TeamManagementSnapshotRow;
}): ObjectiveDraft {
  const values = [
    { key: "pow", label: "POW", value: input.row.ppsPow, bias: input.profile?.powBias ?? input.identity?.pow ?? 0 },
    { key: "spe", label: "SPE", value: input.row.ppsSpe, bias: input.profile?.speBias ?? input.identity?.spe ?? 0 },
    { key: "men", label: "MEN", value: input.row.ppsMen, bias: input.profile?.menBias ?? input.identity?.men ?? 0 },
    { key: "soc", label: "SOC", value: input.row.ppsSoc, bias: input.profile?.socBias ?? input.identity?.soc ?? 0 },
  ].sort((left, right) => right.bias - left.bias);
  const top = values[0] ?? { key: "pow", label: "POW", value: input.row.ppsPow, bias: 0 };
  const target = 28;
  return {
    objectiveId: `sport-axis-${top.key}`,
    category: "sport",
    label: `${top.label}-Achse stark abschliessen`,
    targetValue: `>= ${target} PPs`,
    currentValue: roundValue(top.value ?? 0, 1),
    status: statusForMin(top.value ?? null, target),
    rewardCash: 4,
    boardConfidenceDelta: statusForMin(top.value ?? null, target) === "completed" ? 0.4 : -0.3,
    source: "team_profile_axis_bias",
  };
}

export function getAxisRankObjective(input: {
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
}): ObjectiveDraft | null {
  const axis = getPrimaryAxis(input);
  const teamToken = getTeamObjectiveToken(input.team);
  const bias = getAxisBias({ axis, identity: input.identity, profile: input.profile });
  const ambition = input.profile?.bias.starPriority ?? input.identity?.ambition ?? 5;
  const explicitPowerChase = teamToken.includes("giants") || teamToken.includes("t-g");
  const explicitMentalChase = teamToken.includes("wizards") || teamToken.includes("w-w");
  const shouldCreate = explicitPowerChase || explicitMentalChase || bias >= 8 || ambition >= 8;
  if (!shouldCreate) return null;

  const ambitionTarget = explicitPowerChase || explicitMentalChase || bias >= 9 || ambition >= 8 ? 5 : 8;
  const meta = AXIS_OBJECTIVE_META[axis];
  const rank = getAxisRank({ teamId: input.team.teamId, rowsByTeamId: input.rowsByTeamId, axis });
  // ERREICHBARKEIT: der Zielrang war fest 5 bzw. 8 — allein aus Ambition/Bias, ohne Blick darauf, wo das
  // Team auf dieser Achse überhaupt steht. Ein ehrgeiziges Team auf POW-Rang 28 bekam so "Power Top 5",
  // ein Ziel, das ein Kader in einer Saison nicht aufholt. Der Vorstand fordert jetzt höchstens den
  // gleichen Sprung, den er auch beim Ligarang fordert (BOARD_V2_CALIBRATION.maxStretch Plätze) — für
  // Teams, die ohnehin schon in Reichweite sind, bleibt die alte Ambitionsmarke unverändert stehen.
  const stretch = BOARD_V2_CALIBRATION.maxStretch;
  const targetRank =
    rank.rank == null
      ? ambitionTarget
      : clamp(Math.max(ambitionTarget, rank.rank - stretch), 1, Math.max(1, rank.teamCount));
  const status = statusForRank(rank.rank, targetRank);

  return {
    objectiveId: `sport-axis-rank-${axis}-top-${targetRank}`,
    category: "sport",
    label: `${meta.fullLabel} Top ${targetRank}`,
    detail:
      rank.rank == null
        ? `${meta.label}-Ligarang noch offen.`
        : `${meta.label}-Rang #${rank.rank}/${rank.teamCount} mit ${roundValue(rank.value ?? 0, 1)} PPs.`,
    actionHint: `${meta.label}-Spezialisten, passende Klassen/Farben und Training fuer diese Achse priorisieren.`,
    targetValue: `Top ${targetRank}`,
    currentValue: rank.rank == null ? "offen" : `#${rank.rank}`,
    status,
    rewardCash: targetRank <= 5 ? 6 : 4,
    penaltyCash: status === "failed" ? 2 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.55 : status === "at_risk" ? -0.15 : -0.45,
    rankTarget: true,
    source: explicitPowerChase || explicitMentalChase ? "team_signature_axis_rank_goal" : "team_profile_axis_rank_goal",
  };
}

/**
 * START_ZIELE: das eine verbindliche Bereichsziel des Klubs (Platz in der eigenen Liga nach Saisonpunkten dieser Farbe). Bereich und Ziel-Platz stehen seit dem Anlegen
 * fest (`lib/board/start-ziele-stand.ts`), nur der Stand wird nachgerechnet.
 */
function getStartBereichObjective(input: {
  gameState: GameState;
  team: Team;
  ziel: StartZielTeam;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
}): ObjectiveDraft {
  const axis = input.ziel.bereich;
  const meta = AXIS_OBJECTIVE_META[axis];
  const rank = getAxisRank({
    teamId: input.team.teamId,
    rowsByTeamId: resolveLeagueScopedRows({ gameState: input.gameState, teamId: input.team.teamId, rowsByTeamId: input.rowsByTeamId }),
    axis,
  });
  const targetRank = input.ziel.bereichRang;
  // Vor dem ersten Spieltag gibt es keine Punkte: offen, nicht "verfehlt".
  const status: TeamSeasonObjectiveStatus = rank.rank == null ? "open" : statusForRank(rank.rank, targetRank);
  return {
    objectiveId: `sport-axis-rank-${axis}-top-${targetRank}`,
    category: "sport",
    label: `${meta.fullLabel}: unter die besten ${targetRank}`,
    detail: `Gewertet wird dein Platz in der Liga nach Saisonpunkten in den ${meta.fullLabel}-Disziplinen.${rank.rank == null ? "" : ` Aktuell Platz ${rank.rank}.`}`,
    actionHint: `Beim Kaufen und Aufstellen auf ${meta.fullLabel} achten.`,
    targetValue: `Top ${targetRank}`,
    currentValue: rank.rank == null ? "offen" : `#${rank.rank}`,
    status,
    rewardCash: targetRank <= 5 ? 6 : 4,
    boardConfidenceDelta: status === "completed" ? 0.55 : status === "failed" ? -0.45 : status === "at_risk" ? -0.15 : 0,
    source: START_BEREICH_ZIEL_SOURCE,
  };
}

/** Das Bereichsziel, ggf. am Verhandlungstisch getauscht (anderer Rang oder Stimmung statt Bereich). */
function getBereichZielMitTausch(input: Parameters<typeof getStartBereichObjective>[0]): ObjectiveDraft {
  const zustand = input.gameState.seasonState.vorstandBudget?.[input.team.teamId];
  const tausch = zustand && zustand.seasonId === input.gameState.season.id ? zustand.tisch?.bereich : null;
  if (!tausch) return getStartBereichObjective(input);
  if (tausch.art !== "stimmung") return getStartBereichObjective({ ...input, ziel: { ...input.ziel, bereichRang: tausch.rang ?? input.ziel.bereichRang } });
  const moral = teamMoralSchnitt(input.gameState, input.team.teamId);
  const aus = getRemainingMatchdays(input.gameState) === 0;
  const status: TeamSeasonObjectiveStatus = !aus ? "open" : moral != null && moral >= 60 ? "completed" : "failed";
  return {
    objectiveId: "vorstand-tisch-bereich",
    category: "morale",
    label: "Stimmung ab 60 (statt Bereichsziel)",
    detail: "Am Verhandlungstisch gegen das Bereichsziel getauscht: die Mannschaft soll am Saisonende im Schnitt mindestens 60 Moral haben.",
    targetValue: ">= 60",
    currentValue: moral ?? "offen",
    status,
    boardConfidenceDelta: status === "completed" ? 0.55 : status === "failed" ? -0.45 : 0,
    source: START_BEREICH_ZIEL_SOURCE,
  };
}

function getAllRoundAxisObjective(input: {
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
}): ObjectiveDraft | null {
  const teamToken = getTeamObjectiveToken(input.team);
  const biases = (Object.keys(AXIS_OBJECTIVE_META) as AxisKey[]).map((axis) =>
    getAxisBias({ axis, identity: input.identity, profile: input.profile }),
  );
  const maxBias = Math.max(...biases);
  const minBias = Math.min(...biases);
  const isAllRounder = teamToken.includes("teachers") || teamToken.includes("t-t") || maxBias - minBias <= 3;
  if (!isAllRounder) return null;

  const ranks = (Object.keys(AXIS_OBJECTIVE_META) as AxisKey[]).map((axis) => ({
    axis,
    ...getAxisRank({ teamId: input.team.teamId, rowsByTeamId: input.rowsByTeamId, axis }),
  }));
  const teamCount = ranks[0]?.teamCount ?? input.rowsByTeamId.size;
  const targetRank = Math.ceil(Math.max(teamCount, 1) / 2);
  const inTopHalf = ranks.filter((rank) => rank.rank != null && rank.rank <= targetRank).length;
  const worstRank = Math.max(...ranks.map((rank) => rank.rank ?? teamCount));
  const status: TeamSeasonObjectiveStatus =
    inTopHalf >= 4 ? "completed" : inTopHalf >= 3 || worstRank <= targetRank + 2 ? "at_risk" : "failed";
  const current = ranks
    .map((rank) => `${AXIS_OBJECTIVE_META[rank.axis].label} #${rank.rank ?? "-"}`)
    .join(" / ");

  return {
    objectiveId: "sport-axis-allround-tophalf",
    category: "sport",
    label: "Alle Achsen obere Haelfte",
    detail: `Ziel: POW/SPE/MEN/SOC jeweils Top ${targetRank}. Aktuell ${current}.`,
    actionHint: "Keine Achse komplett fallen lassen: Kader, Training und Powers breit absichern.",
    targetValue: `4/4 Achsen Top ${targetRank}`,
    currentValue: `${inTopHalf}/4`,
    status,
    rewardCash: 5,
    penaltyCash: status === "failed" ? 2 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.5 : status === "at_risk" ? -0.1 : -0.45,
    rankTarget: true,
    source: "team_profile_allround_axis_goal",
  };
}

function getFacilityObjective(gameState: GameState, team: Team, profile: TeamStrategyProfile | null): ObjectiveDraft {
  const facilities = gameState.seasonState.teamFacilities?.[team.teamId]?.facilities ?? {};
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === team.teamId) ?? null;
  const developmentTendency = getTeamDevelopmentTendency({ team, identity, profile });
  const wantsRecovery =
    (profile?.strategySummary ?? "").toLowerCase().includes("risk") ||
    (profile?.bias?.riskTolerance ?? 5) >= 8;
  const facilityId = wantsRecovery ? "recovery_center" : "training_center";
  const level = facilities[facilityId]?.level ?? 0;
  const targetLevel = wantsRecovery
    ? 1
    : Math.max(1, Math.round(developmentTendency.trainingFacilityTargetLevel));
  const developmentFocused = !wantsRecovery && developmentTendency.score >= 0.35;
  return {
    objectiveId: `facility-${facilityId}`,
    category: "facility",
    label: developmentFocused
      ? `Trainingszentrum L${targetLevel} (Entwicklung)`
      : wantsRecovery
        ? "Reha-Zentrum aufbauen"
        : "Trainingszentrum aufbauen",
    targetValue: `Level >= ${targetLevel}`,
    currentValue: level,
    status: level >= targetLevel ? "completed" : level >= targetLevel - 1 ? "at_risk" : "open",
    rewardCash: roundValue(3 + developmentTendency.score * 2, 0),
    boardConfidenceDelta: level >= targetLevel ? 0.3 : 0,
    source: developmentFocused ? "team_development_tendency" : "facility_strategy_profile",
  };
}

function getDevelopmentObjective(gameState: GameState, row: TeamManagementSnapshotRow, team: Team): ObjectiveDraft {
  const xpSpent = (gameState.playerProgressionEvents ?? [])
    .filter((event) => event.teamId === team.teamId && event.seasonId === gameState.season.id)
    .reduce((sum, event) => sum + (event.xpSpent ?? 0), 0);
  const target = Math.max(80, row.rosterCount * 20);
  return {
    objectiveId: "development-xp-spend",
    category: "development",
    label: "XP sinnvoll investieren",
    targetValue: target,
    currentValue: xpSpent,
    status: xpSpent >= target ? "completed" : xpSpent >= target * 0.5 ? "at_risk" : "open",
    rewardCash: 2,
    boardConfidenceDelta: xpSpent >= target ? 0.3 : 0,
    source: "player_progression_events",
  };
}

/**
 * FORMKARTEN-AUSBEUTE im Ligavergleich.
 *
 * VORHER: „Formfarben abdecken — 3+ Farben". Am Live-Save gemessen: 32 von 32 Teams erfüllt. Genau
 * die Sorte Ziel, die der V2-Umbau laut eigenem Kommentar abschaffen sollte (`cash-positive`,
 * `roster >= N`) — es fragt nicht nach Leistung, sondern danach, ob überhaupt gespielt wurde.
 *
 * JETZT wird der NENNWERT der AUSGESPIELTEN Karten gezählt und gegen die Liga gestellt. Das ist die
 * Größe, die auf dem Spieltag wirkt, und sie trennt die Teams tatsächlich: wer seine Karten setzt
 * statt sie verfallen zu lassen, steht vorn.
 *
 * GEZÄHLT WIRD ÜBER `buildSeasonFormCardBonusByTeamId` — dieselbe Quelle, aus der die Spalte
 * „Formkarten" im Saisonstand kommt. Das ist keine Bequemlichkeit: die Karten liegen paarweise im
 * Spielstand (zu jeder +8 gehört eine −8 desselben Spielers), die reine Summe über `formCards` ist
 * deshalb per Konstruktion 0. Nur die Zuordnung über die Aufstellungen (`lineupDrafts`) weiss, WELCHE
 * Karte wirklich aufs Feld kam. Eine zweite eigene Rechnung hier hätte still 0 für die ganze Liga
 * gemeldet — nachgemessen am Live-Save genau so passiert.
 *
 * SOLANGE NIEMAND GESPIELT HAT, steht das Ziel auf „offen" statt auf „erfüllt". Über den Rang
 * allein wäre am ersten Spieltag die ganze Liga bei 0 gleichauf — also alle auf Rang 1 und alle
 * erfüllt. Das wäre der alte Fehler in neuem Gewand.
 */
function getFormColorObjective(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null;
}): ObjectiveDraft {
  // Liga-weit: im Merker-Block einmal je Stand, nicht je Team.
  const bonusByTeamId = gemerkt("formkarten-bonus", input.gameState, () => buildSeasonFormCardBonusByTeamId(input.gameState, input.gameState.season.id));
  // Teams ohne Eintrag haben noch keine Karte gespielt — das ist eine 0, keine Lücke: sie hatten
  // dieselbe Gelegenheit wie alle anderen.
  const valueByTeamId = new Map<string, number>(
    input.gameState.teams
      .filter((team) => !isLeagueSplitActive(input.gameState) || getLeagueOf(input.gameState, team.teamId) === getLeagueOf(input.gameState, input.team.teamId))
      .map((team) => [team.teamId, bonusByTeamId.get(team.teamId)?.total ?? 0]),
  );
  const gespielteKarten = [...bonusByTeamId.values()].reduce((sum, entry) => sum + entry.cards, 0);

  const standing = buildLeagueMetricStanding({
    teamId: input.team.teamId,
    values: [...valueByTeamId.entries()].map(([teamId, value]) => ({ teamId, value })),
    direction: "higher_is_better",
  });
  const target = resolveLeagueRankTarget({
    teamCount: standing.teamCount,
    demand: input.identity?.ambition ?? 5,
  });
  const status =
    gespielteKarten === 0
      ? ("open" satisfies TeamSeasonObjectiveStatus)
      : statusForLeagueRank({ rank: standing.rank, targetRank: target.targetRank, teamCount: standing.teamCount });

  return {
    objectiveId: "roster-form-color-cover",
    category: "roster",
    label: `Formkarten-Ausbeute: Ligarang ${target.bandPhrase}`,
    detail:
      gespielteKarten === 0
        ? "Nennwert der in dieser Saison ausgespielten Formkarten, verglichen mit der Liga. Es wurde noch keine Karte gespielt."
        : `Nennwert der ausgespielten Formkarten: ${formatObjectiveMoney(standing.value)} — Rang ${standing.rank} von ` +
          `${standing.teamCount}, Ligamedian ${formatObjectiveMoney(standing.median)}. Gefordert ist ` +
          `ein Platz ${target.bandPhrase} (Rang ${target.targetRank} oder besser).`,
    actionHint:
      "Formkarten wirken am Spieltag: starke Karten dort setzen, wo die Disziplin zum Spieler passt, statt sie verfallen zu lassen.",
    targetValue: target.targetRank,
    currentValue: gespielteKarten === 0 ? null : standing.rank,
    status,
    boardConfidenceDelta: status === "completed" ? ZIEL_VERTRAUEN["roster-form-color-cover"].erfuellt : status === "failed" ? ZIEL_VERTRAUEN["roster-form-color-cover"].verfehlt : 0,
    source: "season_formcards",
  };
}

function getNextMatchdayTop10Objective(gameState: GameState, team: Team): ObjectiveDraft {
  const matchdayId = gameState.matchdayState.matchdayId;
  const result = (gameState.seasonState.matchdayResults ?? []).find(
    (entry) => entry.seasonId === gameState.season.id && entry.matchdayId === matchdayId && entry.status === "preview_applied",
  );
  const resultRanks = result
    ? (gameState.seasonState.disciplineResults ?? [])
        .filter((entry) => entry.matchdayResultId === result.id && entry.teamId === team.teamId)
        .map((entry) => entry.rank)
    : [];
  const bestRank = resultRanks.length ? Math.min(...resultRanks) : null;
  const schedule = (gameState.seasonState.disciplineSchedule ?? []).find((entry) => entry.matchdayId === matchdayId);
  const label =
    schedule?.discipline1?.displayName && schedule?.discipline2?.displayName
      ? `Nächster Spieltag: Top 10 in ${schedule.discipline1.displayName}/${schedule.discipline2.displayName}`
      : "Nächster Spieltag: Top 10 in D1/D2";

  return {
    objectiveId: "sport-next-matchday-top10",
    category: "sport",
    label,
    targetValue: "Top 10",
    currentValue: bestRank == null ? "offen" : bestRank,
    status: bestRank == null ? "open" : bestRank <= 10 ? "completed" : bestRank <= 14 ? "at_risk" : "failed",
    rewardCash: 2,
    boardConfidenceDelta: bestRank != null && bestRank <= 10 ? 0.25 : bestRank != null && bestRank > 14 ? -0.25 : 0,
    rankTarget: true,
    source: result ? "discipline_results_current_matchday" : "season_discipline_schedule",
  };
}

function getRosterPlayerIds(gameState: GameState, teamId: string) {
  return gameState.rosters.filter((entry) => entry.teamId === teamId).map((entry) => entry.playerId);
}

function teamMoralSchnitt(gameState: GameState, teamId: string): number | null {
  const gespeichert = new Map(
    (gameState.playerMoraleState ?? []).filter((entry) => entry.teamId === teamId).map((entry) => [entry.playerId, entry.morale] as const),
  );
  const werte = getRosterPlayerIds(gameState, teamId).map((playerId) => gespeichert.get(playerId) ?? 60);
  return werte.length ? roundValue(werte.reduce((summe, moral) => summe + moral, 0) / werte.length, 1) : null;
}

function getTeamMoraleObjective(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
}): ObjectiveDraft {
  const target = (input.profile?.bias.harmonyStrictness ?? input.identity?.harmony ?? 5) >= 8 ? 68 : 60;
  const averageMorale = teamMoralSchnitt(input.gameState, input.team.teamId);
  const status = statusForMin(averageMorale, target);

  return {
    objectiveId: "morale-team-average",
    category: "morale",
    label: target >= 68 ? "Team-Moral hoch halten" : "Kabine stabil halten",
    targetValue: `>= ${target}`,
    currentValue: averageMorale == null ? "offen" : averageMorale,
    status,
    rewardCash: status === "completed" ? 2 : undefined,
    penaltyCash: status === "failed" ? 2 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.45 : status === "failed" ? -0.7 : status === "at_risk" ? -0.15 : 0,
    source: averageMorale != null ? "stored_player_morale_average" : "player_morale_pending",
  };
}

function getTopPlayerObjective(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
}): ObjectiveDraft | null {
  const starPriority = input.profile?.bias.starPriority ?? input.identity?.ambition ?? 5;
  const elitePriority = input.profile?.bias.eliteSmallRosterPreference ?? 5;
  if (starPriority < 7 && elitePriority < 7) return null;

  const rosterIds = new Set(getRosterPlayerIds(input.gameState, input.team.teamId));
  const currentSeasonResultIds = new Set(
    (input.gameState.seasonState.matchdayResults ?? [])
      .filter((entry) => entry.seasonId === input.gameState.season.id)
      .map((entry) => entry.id),
  );
  const ranks = (input.gameState.seasonState.playerDisciplinePerformances ?? [])
    .filter((entry) => entry.teamId === input.team.teamId)
    .filter((entry) => rosterIds.has(entry.playerId))
    .filter((entry) => currentSeasonResultIds.size === 0 || currentSeasonResultIds.has(entry.matchdayResultId))
    .map((entry) => entry.rankInDiscipline)
    .filter((rank) => Number.isFinite(rank));
  const bestRank = ranks.length ? Math.min(...ranks) : null;
  const status = bestRank == null ? "open" : bestRank <= 5 ? "completed" : bestRank <= 10 ? "at_risk" : "failed";

  return {
    objectiveId: "player-top5-discipline-star",
    category: "player",
    label: "Top-5 Diszi-Spieler stellen",
    targetValue: "Top 5",
    currentValue: bestRank == null ? "offen" : bestRank,
    status,
    rewardCash: status === "completed" ? 4 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.55 : status === "failed" ? -0.35 : status === "at_risk" ? 0.1 : 0,
    rankTarget: true,
    source: ranks.length ? "player_discipline_performance_rank" : "player_performance_pending",
  };
}

export function getMatchdayMedalObjective(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
}): ObjectiveDraft | null {
  const ambition = input.identity?.ambition ?? 5;
  const starPriority = input.profile?.bias.starPriority ?? ambition;
  const scheduled = input.gameState.season.matchdayIds?.length ?? 0;
  if (scheduled < 1 || (ambition < 6 && starPriority < 7)) return null;
  // STÄRKE-GATE: eine Spieltagsmedaille ist ein Top-3-Platz in der Teamwertung EINES Spieltags. Das Ziel
  // hing bisher allein an Ambition/Star-Priorität — ein ehrgeiziges, sportlich aber schwaches Team bekam
  // damit eine über die ganze Saison unerreichbare Vorgabe (gemessen: "0, bestes Team-Rank #5 · Ziel 1"
  // bei Liga-Rang 19). Wer nach Stärke-Erwartung nicht in Medaillennähe steht, bekommt sie gar nicht erst.
  // Mit Liga-Split ligalokal (wie getSportTargetV2): sonst steht ein Liga-2-Team im Staerkerang 17..32
  // und faellt nie ins Medaillen-Gate. Ohne Split unveraendert ueber alle Zeilen.
  const leagueSize = Math.max(
    1,
    resolveLeagueScopedRows({ gameState: input.gameState, teamId: input.team.teamId, rowsByTeamId: input.rowsByTeamId }).size,
  );
  const expectedRank = clamp(
    resolveExpectedLeagueRank({ teamId: input.team.teamId, rowsByTeamId: input.rowsByTeamId, gameState: input.gameState }),
    1,
    leagueSize,
  );
  const eligibleRank = Math.max(
    BOARD_V2_MEDALS.eligibleExpectedRankFloor,
    Math.ceil(leagueSize * BOARD_V2_MEDALS.eligibleExpectedRankFraction),
  );
  if (expectedRank > eligibleRank) return null;
  const doubleRank = Math.max(1, Math.ceil(leagueSize * BOARD_V2_MEDALS.doubleTargetExpectedRankFraction));
  // Zwei Medaillen fordert der Vorstand nur von der echten Spitze — der frühere shortCode-Sonderfall
  // (M-M / Z-H) hing an Teamnamen statt an Stärke und verlangte das auch von einem abgestürzten Titelteam.
  const target = expectedRank <= doubleRank && (ambition >= 8 || starPriority >= 8) ? 2 : 1;
  const summary = getTeamMatchdayMedalSummary(input.gameState, input.team.teamId);
  const remaining = getRemainingMatchdays(input.gameState);
  const status = statusForSeasonCount({
    current: summary.medals,
    target,
    remaining,
    played: summary.matchdaysWithScores,
    total: scheduled,
  });

  return {
    objectiveId: "sport-matchday-medals",
    category: "sport",
    label: target >= 2 ? `${target} Spieltagsmedaillen holen` : "Spieltagsmedaille holen",
    targetValue: target,
    currentValue:
      summary.medals > 0
        ? `${summary.medals} (${summary.gold}/${summary.silver}/${summary.bronze})`
        : summary.matchdaysWithScores > 0
          ? `0, bestes Team-Rank #${summary.bestRank ?? "-"}`
          : "offen",
    status,
    rewardCash: status === "completed" ? (target >= 2 ? 7 : 4) : undefined,
    penaltyCash: status === "failed" ? (target >= 2 ? 3 : 1) : undefined,
    boardConfidenceDelta: status === "completed" ? 0.65 : status === "failed" ? -0.65 : status === "at_risk" ? -0.2 : 0,
    source: "matchday_team_score_rank",
  };
}

function getPlayerTop50Objective(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
}): ObjectiveDraft | null {
  const ambition = input.identity?.ambition ?? 5;
  const starPriority = input.profile?.bias.starPriority ?? ambition;
  if (ambition < 5 && starPriority < 5) return null;

  const summary = getPlayerPeakSummary(input.gameState, input.team.teamId);
  const remaining = getRemainingMatchdays(input.gameState);
  const played = getCurrentSeasonMatchdayResults(input.gameState).length;
  const status = statusForSeasonCount({
    current: summary.top50Count > 0 ? 1 : 0,
    target: 1,
    remaining,
    played,
    total: input.gameState.season.matchdayIds?.length ?? 0,
  });

  return {
    objectiveId: "player-top50-season",
    category: "player",
    label: "Top-50-Spieler stellen",
    targetValue: "Top 50",
    currentValue: summary.bestRank == null ? "offen" : `#${summary.bestRank}`,
    status,
    rewardCash: status === "completed" ? 2 : undefined,
    penaltyCash: status === "failed" ? 1 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.35 : status === "failed" ? -0.3 : status === "at_risk" ? -0.1 : 0,
    rankTarget: true,
    source: summary.bestRank == null ? "player_performance_pending" : "player_discipline_performance_rank",
  };
}

function getPlayerTop20Objective(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
}): ObjectiveDraft {
  const ambition = input.identity?.ambition ?? 5;
  const starPriority = input.profile?.bias.starPriority ?? ambition;
  const wantsRepeatPeak = ambition >= 7 || starPriority >= 7;
  const target = wantsRepeatPeak ? 3 : 1;
  const summary = getPlayerPeakSummary(input.gameState, input.team.teamId);
  const current = wantsRepeatPeak ? summary.maxTop20ByPlayer : summary.top20Count > 0 ? 1 : 0;
  const remaining = getRemainingMatchdays(input.gameState);
  const played = getCurrentSeasonMatchdayResults(input.gameState).length;
  const status = statusForSeasonCount({
    current,
    target,
    remaining,
    played,
    total: input.gameState.season.matchdayIds?.length ?? 0,
  });

  return {
    objectiveId: wantsRepeatPeak ? "player-top20-repeat" : "player-top20-breakthrough",
    category: "player",
    label: wantsRepeatPeak ? "Ein Spieler 3x Top 20" : "Top-20-Durchbruch schaffen",
    targetValue: wantsRepeatPeak ? "3x Top 20 mit einem Spieler" : "1x Top 20",
    currentValue:
      summary.bestRank == null
        ? "offen"
        : wantsRepeatPeak
          ? `${summary.maxTop20ByPlayer}/${target} · Rang ${summary.bestRank}`
          : `Rang ${summary.bestRank}`,
    status,
    rewardCash: status === "completed" ? (wantsRepeatPeak ? 5 : 3) : undefined,
    penaltyCash: status === "failed" ? (wantsRepeatPeak ? 2 : 1) : undefined,
    boardConfidenceDelta: (() => {
      const folge = ZIEL_VERTRAUEN[wantsRepeatPeak ? "player-top20-repeat" : "player-top20-breakthrough"];
      return status === "completed" ? folge.erfuellt : status === "failed" ? folge.verfehlt : status === "at_risk" ? folge.knapp : 0;
    })(),
    rankTarget: true,
    source: summary.bestRank == null ? "player_performance_pending" : "player_discipline_performance_rank",
  };
}

function getRebuildCashObjective(input: {
  team: Team;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  /** Fuer den Ligavergleich: nur die eigene Liga zaehlt (Rang 1 von 16, nicht von 32). */
  gameState?: GameState | null;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  /** `false` = die Einnahmen der Saison sind noch nicht gebucht, der Wert ist eine Hochrechnung. */
  settled: boolean;
}): ObjectiveDraft | null {
  const cashPriority = input.profile?.bias.cashPriority ?? input.identity?.finances ?? 5;
  const ambition = input.identity?.ambition ?? 5;
  if (cashPriority < 8 && ambition > 4) return null;

  // GEMESSEN am Live-Save: die alte feste Marke „65 % des Budgets" traf drei Teams mit 8,7 / 35,6 /
  // −1,2 Cash gegen Vorgaben von 159,3 / 136,5 / 195 — allesamt unerreichbar, weil Cash mitten in
  // der Saison am Boden liegt und die Einnahmen erst am Ende kommen. Der Puffer wird deshalb gegen
  // die LIGA gemessen: wer im Vergleich zu den anderen 31 Teams liquide dasteht, hat den Puffer.
  const roh = cashPufferStand({ gameState: input.gameState, teamId: input.row.teamId, rowsByTeamId: input.rowsByTeamId });
  const standing = { ...roh, rank: input.gameState?.nebelKasse?.raenge?.[input.row.teamId]?.cashPuffer ?? roh.rank };
  const target = resolveLeagueRankTarget({ teamCount: standing.teamCount, demand: cashPriority });
  const rawStatus = statusForLeagueRank({ rank: standing.rank, targetRank: target.targetRank, teamCount: standing.teamCount });
  // Wie beim Gehaltsziel: ein Konto im Minus ist keine Hochrechnung, sondern ein Befund.
  const cashDistress = isCashDistress(input.row.cash);
  const provisional = !input.settled && !cashDistress;
  const status = cashDistress
    ? ("failed" satisfies TeamSeasonObjectiveStatus)
    : provisional
      ? capProvisionalObjectiveStatus(rawStatus)
      : rawStatus;

  return {
    objectiveId: "finance-rebuild-cash-buffer",
    category: "finance",
    // Das Label nennt jetzt IMMER die gemessene Größe. Vorher hiess dasselbe Ziel bei niedriger
    // cashPriority „Rebuild-Kosten klein halten" — gemessen wurde aber der Cashbestand, nicht die
    // Kosten. Wer das Label las, suchte eine Ausgabengrenze, die es nie gab.
    label: `Cashpuffer: Ligarang ${target.bandPhrase}`,
    detail:
      standing.rank == null
        ? "Cashbestand im Ligavergleich. Es fehlen Cash-Daten."
        : `Cashbestand im Ligavergleich: ${formatObjectiveMoney(standing.value)} — Rang ${standing.rank} von ` +
          `${standing.teamCount}, Ligamedian ${formatObjectiveMoney(standing.median)}. Gefordert ist ` +
          `ein Platz ${target.bandPhrase} (Rang ${target.targetRank} oder besser).` +
          (provisional ? " Hochrechnung: die Einnahmen der Saison sind noch nicht gebucht." : "") +
          (cashDistress ? " Das Konto steht im Minus — der Puffer ist damit unabhängig vom Rang verfehlt." : ""),
    actionHint:
      "Liquide bleiben heisst nicht sparen um jeden Preis: Verkäufe zum richtigen Zeitpunkt, keine Gehälter, die den Puffer über die Saison aufzehren.",
    targetValue: target.targetRank,
    currentValue: standing.rank,
    status,
    rewardCash: status === "completed" ? 3 : undefined,
    penaltyCash: status === "failed" ? 2 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.35 : status === "failed" ? -0.45 : -0.1,
    provisional,
    source: "team_identity_finance_rebuild",
  };
}

function getRivalryObjective(input: {
  gameState: GameState;
  team: Team;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
}): ObjectiveDraft | null {
  const rivalry = getPrimaryTeamRivalry(input.gameState, input.team.teamId);
  if (!rivalry) return null;
  const rivalTeamId = rivalry.teamAId === input.team.teamId ? rivalry.teamBId : rivalry.teamAId;
  const rivalRow = input.rowsByTeamId.get(rivalTeamId) ?? null;
  const rivalTeam = input.gameState.teams.find((team) => team.teamId === rivalTeamId) ?? null;
  if (!rivalRow || !rivalTeam) return null;

  const axisKey =
    rivalry.theme === "power"
      ? "ppsPow"
      : rivalry.theme === "speed"
        ? "ppsSpe"
        : rivalry.theme === "mental"
          ? "ppsMen"
          : rivalry.theme === "social"
            ? "ppsSoc"
            : null;
  if (axisKey) {
    const ownValue = input.row[axisKey] ?? 0;
    const rivalValue = rivalRow[axisKey] ?? 0;
    const status =
      ownValue > rivalValue ? "completed" : ownValue >= rivalValue * 0.92 ? "at_risk" : "failed";
    const axisLabel = rivalry.theme === "power" ? "POW" : rivalry.theme === "speed" ? "SPE" : rivalry.theme === "mental" ? "MEN" : "SOC";
    return {
      objectiveId: `rivalry-${rivalTeamId}-${rivalry.theme}`,
      category: "sport",
      label: `${axisLabel}-Rivalen ${rivalTeam.shortCode} schlagen`,
      targetValue: `> ${rivalTeam.shortCode}`,
      currentValue: `${roundValue(ownValue, 1)} / ${roundValue(rivalValue, 1)}`,
      status,
      rewardCash: status === "completed" ? 5 : undefined,
      penaltyCash: status === "failed" ? 2 : undefined,
      boardConfidenceDelta: status === "completed" ? 0.55 : status === "at_risk" ? -0.1 : -0.55,
      source: `team_rivalry_matrix:${rivalry.rivalryId}`,
    };
  }

  const ownRank = input.row.rank;
  const rivalRank = rivalRow.rank;
  const status =
    ownRank == null || rivalRank == null
      ? "open"
      : ownRank < rivalRank
        ? "completed"
        : ownRank <= rivalRank + 3
          ? "at_risk"
          : "failed";
  return {
    objectiveId: `rivalry-${rivalTeamId}-overall`,
    category: "sport",
    label: `Vor Rivalen ${rivalTeam.shortCode} landen`,
    targetValue: `Rang vor ${rivalTeam.shortCode}`,
    currentValue: ownRank == null || rivalRank == null ? "offen" : `#${ownRank} / #${rivalRank}`,
    status,
    rewardCash: status === "completed" ? 5 : undefined,
    penaltyCash: status === "failed" ? 2 : undefined,
    boardConfidenceDelta: status === "completed" ? 0.5 : status === "at_risk" ? -0.1 : -0.5,
    rankTarget: true,
    source: `team_rivalry_matrix:${rivalry.rivalryId}`,
  };
}

function resolveSeasonNumberFromState(gameState: GameState) {
  const fromId = /season-(\d+)/i.exec(gameState.season.id)?.[1];
  const fromName = /season\s+(\d+)/i.exec(gameState.season.name)?.[1];
  const parsed = Number(fromId ?? fromName);
  return Number.isFinite(parsed) ? parsed : null;
}

const SEASON_ONE_PRESEASON_BOARD_NEUTRAL_PHASES = new Set<GamePhase>([
  "season_end_management",
  "transfer_sell_phase",
  "transfer_buy_phase",
  "lineup_setup",
  "next_season_ready",
]);

export function isSeasonOnePreseasonNeutralBoard(gameState: GameState): boolean {
  if (resolveSeasonNumberFromState(gameState) !== 1) {
    return false;
  }
  const gamePhase = gameState.gamePhase ?? "season_active";
  return SEASON_ONE_PRESEASON_BOARD_NEUTRAL_PHASES.has(gamePhase);
}

function pickFirstObjective(
  objectives: ObjectiveDraft[],
  predicate: (objective: ObjectiveDraft) => boolean,
) {
  return objectives.find(predicate) ?? null;
}

function pickUrgentObjective(objectives: ObjectiveDraft[], category: TeamSeasonObjectiveCategory) {
  return (
    objectives.find((objective) => objective.category === category && objective.status === "failed") ??
    objectives.find((objective) => objective.category === category && objective.status === "at_risk") ??
    objectives.find((objective) => objective.category === category && objective.status === "open") ??
    objectives.find((objective) => objective.category === category) ??
    null
  );
}

/**
 * Regel über das Spiel (Chris): Der Vorstand kann pro Saison nicht zwei Rang-Ziele gleichzeitig
 * verlangen. Das erste vergebene Rang-Ziel bleibt verbindlich — es ist der Slot-1-Sportauftrag, an
 * dem die Saison gemessen wird. Jedes weitere Rang-Ziel im Slate wird zum optionalen Zusatzziel:
 * Es kann Bonus bringen, kostet aber weder Cash noch Vorstandsvertrauen, wenn es verfehlt wird.
 *
 * Das ist eine Entscheidung der VERGABE. Wie ein einzelnes Ziel gegen seine Marke gewertet wird,
 * bleibt unverändert — ein herabgestuftes Ziel zeigt weiter seinen echten Stand, nur ohne Strafe.
 */
function demoteExtraRankTargets(picked: ObjectiveDraft[]): ObjectiveDraft[] {
  let bindingRankTargetTaken = false;
  return picked.map((objective) => {
    if (!objective.rankTarget) return objective;
    if (!bindingRankTargetTaken) {
      bindingRankTargetTaken = true;
      return objective;
    }
    return {
      ...objective,
      optional: true,
      label: `${objective.label} (optional)`,
      penaltyCash: undefined,
      // Bonus bleibt, Abzug entfällt: ein Zusatzziel darf das Vertrauen nur heben.
      boardConfidenceDelta: Math.max(0, objective.boardConfidenceDelta ?? 0),
    };
  });
}

export function selectBoardObjectiveDrafts(input: {
  objectives: ObjectiveDraft[];
  profile: TeamStrategyProfile | null;
  identity: TeamIdentity | null;
  slateSize?: number;
  /** Office 21.11: Kontext der Widerspruchspruefung (Kader unter Soll). Ohne Angabe gelten nur die kontextfreien Regeln. */
  kontext?: ZielKontext;
  /** Vom Vorstand schon festgelegte Ziele (Lieblingsspieler, Vertragslaufzeiten), gegen die ebenfalls geprueft wird. */
  festeZiele?: ObjectiveDraft[];
}) {
  // F4: slate size is dynamic under V2 (3–5 by disposition); defaults to the legacy fixed 4.
  const slateSize = input.slateSize ?? 4;
  const picked: ObjectiveDraft[] = [];
  // Widerspruchspruefung (Chris 21.11.): verlangt ein Ziel, was ein anderes verbietet, fliegt es raus und das naechste rueckt nach.
  let verworfen: { label: string; weil: string } | null = null;
  const add = (objective: ObjectiveDraft | null) => {
    if (!objective || picked.some((entry) => entry.objectiveId === objective.objectiveId)) return;
    if (picked.length >= slateSize) return;
    const weil = ersterWiderspruch([...picked, ...(input.festeZiele ?? [])], objective, input.kontext ?? {});
    if (weil) {
      verworfen = verworfen ?? { label: objective.label, weil };
      return;
    }
    picked.push(verworfen ? { ...objective, ersetzt: verworfen } : objective);
    verworfen = null;
  };

  // Slot 1 (primary sport goal): the expectation-rank objective — "beat the finish your squad
  // strength predicts" — replaces the fixed sport-rank-X target for every team. sport-rank-X
  // remains only as an immediate fallback (expectation-rank currently always returns non-null,
  // so in practice it wins slot 1).
  const expectationRankPicked = pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "expectation-rank");
  add(
    expectationRankPicked ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId.startsWith("sport-rank-")),
  );

  const cashPriority = input.profile?.bias.cashPriority ?? input.identity?.finances ?? 5;
  const urgentEconomy =
    pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "finance-cash-positive" && objective.status === "failed") ??
    pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "transfer-profit" && cashPriority >= 8) ??
    pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "finance-rebuild-cash-buffer") ??
    pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "finance-salary-ratio" && objective.status !== "completed") ??
    pickUrgentObjective(input.objectives, "finance");
  add(urgentEconomy);
  // Wurde das Finanzziel wegen eines Widerspruchs verworfen, rueckt das naechste Finanzziel nach (Office 21.11: „wird ersetzt").
  if (verworfen && !picked.some((entry) => entry.category === "finance")) {
    for (const kandidat of input.objectives.filter((entry) => entry.category === "finance")) {
      add(kandidat);
      if (picked.some((entry) => entry.category === "finance")) break;
    }
  }

  add(
    pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "roster-form-color-cover") ??
      pickUrgentObjective(input.objectives, "roster"),
  );

  add(
    pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "sport-axis-allround-tophalf" && objective.status !== "completed") ??
      pickFirstObjective(
        input.objectives,
        (objective) =>
          objective.objectiveId.startsWith("sport-axis-rank-") &&
          objective.source === "team_signature_axis_rank_goal",
      ) ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "sport-axis-allround-tophalf") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "player-top20-breakthrough") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "sport-matchday-medals" && objective.status !== "open") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "player-top20-repeat") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "sport-matchday-medals") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "player-top50-season") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "player-top5-discipline-star") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "sport-signature-wins" && objective.status !== "open") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "sport-upset-avoidance" && objective.status !== "open") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId.startsWith("rivalry-")) ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId.startsWith("sport-axis-")) ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "finance-transfer-ceiling" && objective.status !== "open") ??
      pickFirstObjective(input.objectives, (objective) => objective.objectiveId === "sport-next-matchday-top10") ??
      pickUrgentObjective(input.objectives, "morale") ??
      pickUrgentObjective(input.objectives, "facility") ??
      pickUrgentObjective(input.objectives, "development"),
  );

  for (const objective of input.objectives) {
    // Once expectation-rank holds the sport slot, skip the redundant fixed sport-rank-X target
    // from the general fill loop — both are sport-category rank objectives.
    if (expectationRankPicked && objective.objectiveId.startsWith("sport-rank-")) continue;
    add(objective);
  }

  return demoteExtraRankTargets(picked);
}

function buildSponsorObjectiveDrafts(input: {
  gameState: GameState;
  team: Team;
  row: TeamManagementSnapshotRow;
}): ObjectiveDraft[] {
  const contract = getTeamSponsorContract(input.gameState, input.team.teamId);
  if (!contract) {
    return [
      {
        objectiveId: "sponsor-choice-pending",
        category: "sponsor",
        label: "Sponsor-Vertrag wählen",
        targetValue: "1 von 3 Angeboten",
        currentValue: "offen",
        status: "open",
        actionHint: "Pre-Season oder Team-Board: einen von drei Sponsoren auswählen.",
        source: "sponsor_v2_choice_pending",
      },
    ];
  }

  const drafts: ObjectiveDraft[] = contract.components.map((component) => {
    if (component.kind === "base") {
      return {
        objectiveId: `sponsor-${component.componentId}`,
        category: "sponsor",
        label: component.label,
        targetValue: component.targetValue,
        currentValue: contract.payouts.baseFirstPaid ? "1. Rate gezahlt" : "ausstehend",
        status: contract.payouts.baseSecondPaid ? "completed" : contract.payouts.baseFirstPaid ? "open" : "open",
        rewardCash: component.rewardCash,
        boardConfidenceDelta: 0.2,
        source: "sponsor_v2_contract",
      };
    }
    if (component.kind === "rank") {
      if (contract.sponsorV3) {
        // SPONSOR V3/V4: die Rang-Komponente ist KEINE Zielmarke, sondern die gestaffelte
        // Auszahlungsleiter — jeder Endrang von 1 bis 32 zahlt, nur unterschiedlich viel. Ihr
        // `targetValue` steht auf 1, weil Rang 1 die oberste Sprosse ist. Als Board-Ziel gespiegelt
        // wurde daraus "Ziel Top 1", das 31 von 32 Teams jede Saison verfehlen — inklusive
        // Inbox-Meldung "Board-Ziel verfehlt" und −0,35 Vorstandsvertrauen für ein Team, das nie
        // Titelanwärter war. Die Leiter wird deshalb nur noch informativ gespiegelt: sichtbarer
        // Zwischenstand, aber kein verbindliches Ziel und keine Vertrauenswirkung.
        return {
          objectiveId: `sponsor-${component.componentId}`,
          category: "sponsor",
          label: component.label,
          detail: "Zahlt auf jeder Stufe — je besser der Endrang, desto höher die Sponsorenprämie. Kein Pass-/Fail-Ziel.",
          targetValue: "gestaffelt nach Endrang",
          currentValue: input.row.rank != null ? `Rang ${input.row.rank}` : "—",
          status: "open",
          optional: true,
          rewardCash: component.rewardCash,
          boardConfidenceDelta: 0,
          source: "sponsor_v2_contract",
        };
      }
      const target = typeof component.targetValue === "number" ? component.targetValue : 16;
      const status = evaluateSponsorRankObjective(input.row.rank ?? null, target);
      return {
        objectiveId: `sponsor-${component.componentId}`,
        category: "sponsor",
        label: component.label,
        targetValue: `Top ${target}`,
        currentValue: input.row.rank ?? "—",
        status,
        rewardCash: component.rewardCash,
        penaltyCash: component.penaltyCash,
        boardConfidenceDelta: status === "completed" ? 0.35 : status === "failed" ? -0.35 : 0,
        source: "sponsor_v2_contract",
      };
    }
    if (component.kind === "improvement") {
      const target = typeof component.targetValue === "number" ? component.targetValue : 2;
      const improvement =
        contract.startRank != null && input.row.rank != null ? contract.startRank - input.row.rank : null;
      const status = evaluateSponsorImprovementObjective(contract.startRank, input.row.rank ?? null, target);
      return {
        objectiveId: `sponsor-${component.componentId}`,
        category: "sponsor",
        label: component.label,
        targetValue: `+${target}`,
        currentValue: improvement == null ? "—" : `+${improvement}`,
        status,
        rewardCash: component.rewardCash,
        boardConfidenceDelta: status === "completed" ? 0.3 : 0,
        source: "sponsor_v2_contract",
      };
    }
    /**
     * GEMELDET VON CHRIS: „Ich habe als Saisonziel den Ausbau von 2 Gebäuden meiner Wahl — das habe
     * ich bereits erledigt. Da würde ich erwarten, dass das Ziel schon als abgeschlossen da steht."
     *
     * HIER STAND `evaluateSpecialComponentForObjective` — der BINAERE Alt-Bewerter. Er kennt die
     * V4-Zielachsen nicht und faellt fuer jede von ihnen bis zum abschliessenden `return "open"`
     * durch: ein Achsen-Ziel konnte auf dem Board NIE erfuellt aussehen. Dazu wurde der rohe
     * `targetValue` durchgereicht, sodass auf Chris' Bildschirm woertlich
     * `axisbase:2;axisscale:2;axisoffset:0` stand.
     *
     * `beschreibeSonderziel` liest denselben Stufen-Bewerter, aus dem auch die Abrechnung ihr Geld
     * zieht (`evaluateSpecialComponentStage`) — Anzeige und Auszahlung koennen damit nicht mehr
     * auseinanderlaufen.
     */
    const sonderziel = beschreibeSonderziel(input.gameState, input.team.teamId, component);
    return {
      objectiveId: `sponsor-${component.componentId}`,
      category: "sponsor",
      label: component.label,
      targetValue: sonderziel.zielText ?? component.targetValue,
      currentValue: sonderziel.standText,
      status: sonderziel.status,
      rewardCash: component.rewardCash,
      boardConfidenceDelta: sonderziel.status === "completed" ? 0.4 : 0,
      source: "sponsor_v2_contract",
    };
  });
  // Stempel `sponsorScheinZiel` (22.12.): das 0-C-Platzhalter-Ziel "Endrang Top 1" der Sterne-Vertraege wird in neuen Spielen nicht angelegt.
  return drafts.filter((draft) => !istAbgeschaltetesScheinZiel(input.gameState, { objectiveId: draft.objectiveId, teamId: input.team.teamId, source: draft.source ?? "" }));
}

/**
 * VERGABE UND BEWERTUNG SIND ZWEI VERSCHIEDENE DINGE.
 *
 * Ein Vorstand vergibt seine Saisonziele einmal und misst sie danach. Der Generator hier lieferte
 * beides in einem Aufruf: er baute den Kandidaten-Pool, wählte daraus einen Slate von 3–5 Zielen und
 * gab NUR den Slate zurück. Der Merge (`mergeStoredTeamObjectives`) verglich den gespeicherten
 * Bestand gegen diesen Slate — und warf jedes gespeicherte Ziel weg, das der Slate gerade nicht mehr
 * enthielt. Da die Slate-Auswahl status-abhängig ist (`status !== "completed"`, `pickUrgentObjective`)
 * und die Slate-GRÖSSE am Vorstandsdruck hängt, wählte genau der Moment der Erfüllung ein Ziel ab.
 * Der nächste Refresh löschte es dann samt Reward — am Live-Abbild gemessen: 225 → 222 Ziele, alle
 * drei bereits erfüllt, 11 C Abrechnungswirkung weg.
 *
 * Darum liefert der Generator jetzt beides getrennt:
 *   - `slate`  — die VERGABE: nur beim ersten Mal (noch kein gespeicherter Bestand für die Saison).
 *   - `pool`   — die BEWERTUNG: alle Kandidaten VOR der Auswahl, gegen die ein gespeichertes Ziel
 *                seinen frischen Stand bekommt, egal ob der Slate es heute noch wählen würde.
 *   - `eventAdditions` — die einzigen Ziele, die einem laufenden Bestand noch zuwachsen dürfen
 *                (Sponsor-Spiegel nach der Unterschrift, Budget-Kürzung des Vorstands).
 */
type TeamObjectiveGeneration = {
  /** SPONSOR_ZIEL_TAUSCH: Ersatz fuer ein vergebenes Sponsorziel, wenn der Vertrag keines stellt. */
  sponsorErsatz?: TeamSeasonObjectiveRecord | null;
  slate: TeamSeasonObjectiveRecord[];
  pool: TeamSeasonObjectiveRecord[];
  eventAdditions: TeamSeasonObjectiveRecord[];
};

/**
 * Finanzkonzept V2: der Ausgang von „Alles auf eine Karte“ und das Anzapfen der Ruecklage als Vorstandsziele.
 * Keine Geldstrafe (Chris 18.11.), nur Vertrauen: Treffer des eingefrorenen Ziel-Rangs +0,75, Verfehlen -1,0. Das Anzapfen
 * kostet die beim Anzapfen genannte Vertrauensmenge; sie steht hier als verfehltes Ziel und wirkt in der Abrechnung.
 */
/** VERHANDLUNGSTISCH (24.12.): die am Tisch zugesagten Ziele. Gewertet wird erst bei der Abrechnung (`ERST_BEI_ABRECHNUNG`). */
function baueVerhandlungstischZiele(
  input: { gameState: GameState; team: Team; row: TeamManagementSnapshotRow; rowsByTeamId: Map<string, TeamManagementSnapshotRow> },
  ziele: NonNullable<VorstandBudgetZustand["tisch"]>["ziele"],
): ObjectiveDraft[] {
  const { gameState, team } = input;
  const aus = getRemainingMatchdays(gameState) === 0;
  return ziele.flatMap((z): ObjectiveDraft[] => {
    const wert = z.wert ?? 0;
    let category: ObjectiveDraft["category"] = "sport";
    let label = "";
    let targetValue: string | number = wert;
    let currentValue: string | number = "offen";
    let geschafft = false;
    let gescheitert = false;
    if (z.punkt === "rivale") {
      const rivale = getRivalryObjective(input);
      if (!rivale) return [];
      label = `Zusage am Tisch: ${rivale.label}`;
      targetValue = String(rivale.targetValue ?? "");
      currentValue = String(rivale.currentValue ?? "offen");
      geschafft = aus && rivale.status === "completed";
    } else if (z.punkt === "star") {
      category = "player";
      const summe = getPlayerPeakSummary(gameState, team.teamId);
      label = `Zusage am Tisch: ein Top-${wert}-Spieler`;
      targetValue = `Top ${wert}`;
      currentValue = summe.bestRank == null ? "offen" : `#${summe.bestRank}`;
      geschafft = (wert <= 20 ? summe.top20Count : summe.top50Count) > 0;
    } else if (z.punkt === "blamage") {
      const identity = gameState.teamIdentities.find((e) => e.teamId === team.teamId) ?? null;
      const erwartung = computeTeamExpectation({ row: input.row, rowsByTeamId: input.rowsByTeamId, identity, gameState }).expectedRank;
      const anzahl = zaehleBlamagen({ team, identity, rowsByTeamId: input.rowsByTeamId, gameState }, erwartung);
      label = `Zusage am Tisch: höchstens ${wert}x gegen Schwächere verlieren`;
      targetValue = `<= ${wert}`;
      currentValue = anzahl;
      gescheitert = anzahl > wert;
      geschafft = aus && !gescheitert;
    } else if (z.punkt === "kasse") {
      category = "finance";
      label = `Zusage am Tisch: ${wert} C in der Kasse`;
      targetValue = `>= ${wert} C`;
      currentValue = `${(team.cash ?? 0).toFixed(1)} C`;
      geschafft = aus && (team.cash ?? 0) + 1e-9 >= wert;
      // Das Preisgeld kommt erst nach dem letzten Spieltag: bis dahin nicht als verfehlt werten.
      gescheitert = aus && !geschafft && hasSeasonIncomeBeenBooked(gameState);
    } else if (z.punkt === "haus") {
      category = "facility";
      const stufe = gameState.seasonState.teamFacilities?.[team.teamId]?.facilities?.[z.id as never]?.level ?? 0;
      const name = z.id === "scouting_office" ? "Scouting-Büro" : z.id === "fan_shop" ? "Fanshop" : "Trainingszentrum";
      label = `Zusage am Tisch: ${name} Stufe ${wert}`;
      targetValue = `Stufe ${wert}`;
      currentValue = stufe;
      geschafft = stufe >= wert;
    } else {
      category = "morale";
      const moral = teamMoralSchnitt(gameState, team.teamId);
      label = `Zusage am Tisch: Stimmung ab ${wert}`;
      targetValue = `>= ${wert}`;
      currentValue = moral ?? "offen";
      geschafft = aus && moral != null && moral >= wert;
    }
    const status: TeamSeasonObjectiveStatus = geschafft ? "completed" : gescheitert || (aus && z.punkt !== "kasse") ? "failed" : "open";
    return [
      {
        objectiveId: `vorstand-tisch-${z.punkt}`,
        category,
        label,
        detail: `Am Verhandlungstisch zugesagt. Geschafft bringt ${z.ok.toFixed(2).replace(".", ",")} Vertrauen, verfehlt kostet ${Math.abs(z.nein).toFixed(2).replace(".", ",")}. Gewertet wird am Saisonende, kein Geldabzug.`,
        targetValue,
        currentValue,
        status,
        boardConfidenceDelta: status === "completed" ? z.ok : status === "failed" ? z.nein : 0,
        source: "verhandlungstisch",
      },
    ];
  });
}

/** SOMMER_GELD: was in Woche 4 versprochen oder abgelehnt wurde (`lib/finance/sommer-urteil.ts`). Wirkt aufs Vertrauen, nie auf Geld. */
function buildSommerUrteilDrafts(input: { gameState: GameState; team: Team; row: TeamManagementSnapshotRow }): ObjectiveDraft[] {
  const urteil = sommerUrteilVon(input.gameState, input.team.teamId);
  if (!urteil?.antwort) return [];
  const basis = { category: "finance" as const, source: "vorstand_sommer_urteil", actionHint: null };
  if (urteil.antwort === "zusagen") {
    const ziel = Math.round((urteil.gehalt - urteil.betrag) * 10) / 10;
    const status: TeamSeasonObjectiveStatus = urteil.erfuellt == null ? "open" : urteil.erfuellt ? "completed" : "failed";
    return [{ ...basis, objectiveId: "vorstand-sommer-gehalt", label: `Gehälter auf ${String(ziel).replace(".", ",")} C senken`, detail: "Vor der Saison zugesagt. Geprüft wird am Deadline Day: gehalten bringt 0,30 Vertrauen, verfehlt kostet 0,30. Kein Geldabzug.", targetValue: `${ziel} C`, currentValue: status === "open" ? "offen" : status === "completed" ? "gehalten" : "verfehlt", status, boardConfidenceDelta: status === "completed" ? 0.3 : status === "failed" ? -0.3 : 0 }];
  }
  if (urteil.antwort === "verhandeln" || urteil.antwort === "mehr") {
    const rank = input.row.rank ?? null;
    const ziel = urteil.zielRang ?? 1;
    const aus = getRemainingMatchdays(input.gameState) === 0;
    const geschafft = rank != null && rank <= ziel;
    const status: TeamSeasonObjectiveStatus = !aus || rank == null ? "open" : geschafft ? "completed" : "failed";
    return [{ ...basis, objectiveId: "vorstand-sommer-platz", label: `Versprochen: Platz ${ziel} oder besser`, detail: "Vor der Saison versprochen. Geschafft bringt 0,30 Vertrauen, verfehlt kostet 0,50. Kein Geldabzug.", targetValue: `Top ${ziel}`, currentValue: rank ?? "offen", status, boardConfidenceDelta: status === "completed" ? 0.3 : status === "failed" ? -0.5 : 0 }];
  }
  if (urteil.antwort === "ablehnen") {
    return [{ ...basis, objectiveId: "vorstand-sommer-abgelehnt", label: "Keine Sparzusage", detail: "Vor der Saison nichts zugesagt. Der Vorstand merkt es sich: Vertrauen −0,15. Kein Geldabzug.", targetValue: "Sparen", currentValue: "abgelehnt", status: "failed", boardConfidenceDelta: -0.15 }];
  }
  return [];
}

function buildVorstandBudgetObjectiveDrafts(input: {
  gameState: GameState;
  team: Team;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
}): ObjectiveDraft[] {
  const zustand = input.gameState.seasonState.vorstandBudget?.[input.team.teamId];
  if (!zustand || zustand.seasonId !== input.gameState.season.id) return [];
  const drafts: ObjectiveDraft[] = baueVerhandlungstischZiele(input, zustand.tisch?.ziele ?? []);
  const karte = zustand.alleAufEineKarte;
  // Ersetzt die Karte das Saisonziel, steht sie dort (`getExpectationRankObjective`), nicht als zweite Zeile.
  if (karte && !karte.ersetzt) {
    const rank = input.row.rank ?? null;
    const geschafft = rank != null && rank <= karte.zielRang;
    const status: TeamSeasonObjectiveStatus = rank == null ? "open" : geschafft ? "completed" : "failed";
    drafts.push({
      objectiveId: "vorstand-alles-auf-eine-karte",
      category: "finance",
      label: `Alles auf eine Karte: Top ${karte.zielRang}`,
      detail: `${karte.grund} Erwartung laut Kader: Rang ${karte.erwartungsRang}. Trifft das Team das Ziel, steigt das Vertrauen; verfehlt es, sinkt es. Keine Geldstrafe.`,
      actionHint: "Das Geld ist ausgegeben: jetzt muss die Mannschaft liefern.",
      targetValue: `Top ${karte.zielRang}`,
      currentValue: rank ?? "offen",
      status,
      // Ein erfuelltes Vorstandsziel bringt Geld UND Vertrauen (Chris 18.11.); verfehlt: nur Vertrauen, keine Geldstrafe.
      rewardCash: status === "completed" ? 3 : undefined,
      boardConfidenceDelta: status === "completed" ? 0.75 : status === "failed" ? -1 : 0,
      source: "vorstand_alles_auf_eine_karte",
    });
  }
  // Budget-Gespraech (23.11.): „Bescheiden“ = zusaetzliches, leichteres Rang-Ziel (+0,3 / −0,4); „Ruecklage voll halten“ = +0,2.
  // Beide wirken wie die Zusage „Vertrauen einsetzen“ erst bei der naechsten Festlegung, nicht in der laufenden Quote.
  if (zustand.zielTief && !zustand.zielTief.ersetzt && !karte) {
    const rank = input.row.rank ?? null;
    const geschafft = rank != null && rank <= zustand.zielTief.zielRang;
    const aus = getRemainingMatchdays(input.gameState) === 0;
    const status: TeamSeasonObjectiveStatus = rank == null ? "open" : geschafft ? "completed" : aus ? "failed" : "open";
    drafts.push({
      objectiveId: "vorstand-budget-ziel-tief",
      category: "sport",
      label: `Bescheiden vereinbart: Top ${zustand.zielTief.zielRang}`,
      detail: zustand.zielTief.ausTisch
        ? "Am Verhandlungstisch bekommen: ein leichteres Rang-Ziel. Das Vorstandsziel gilt weiter. Kein Geldabzug."
        : "Im Budget-Gespräch vereinbart: ein Ziel zwei Plätze unter dem des Vorstands, dafür eine Freigabe-Stufe tiefer. Das Vorstandsziel gilt weiter. Kein Geldabzug.",
      targetValue: `Top ${zustand.zielTief.zielRang}`,
      currentValue: rank ?? "offen",
      status,
      boardConfidenceDelta: status === "completed" ? ((zustand.zielTief.plaetze ?? 2) >= 3 ? 0.2 : 0.3) : status === "failed" ? ((zustand.zielTief.plaetze ?? 2) >= 3 ? -0.3 : -0.4) : 0,
      source: "vorstand_budget_gespraech",
    });
  }
  // BUDGET-HEBEL (13.12.): Gehaltsrahmen „Stars holen“ / „Grosszuegig“: verfehlt der Rang das Ziel, kostet es zusaetzlich Vertrauen (−0,20 / −0,10).
  if ((zustand.gehaltsRahmen === "stars" || zustand.gehaltsRahmen === "grosszuegig") && zustand.gehaltsRahmenZielRang != null) {
    const rank = input.row.rank ?? null;
    const geschafft = rank != null && rank <= zustand.gehaltsRahmenZielRang;
    const aus = getRemainingMatchdays(input.gameState) === 0;
    const status: TeamSeasonObjectiveStatus = rank == null ? "open" : geschafft ? "completed" : aus ? "failed" : "open";
    const stars = zustand.gehaltsRahmen === "stars";
    drafts.push({
      objectiveId: "vorstand-budget-gehaltsrahmen",
      category: "finance",
      label: `Gehaltsrahmen ${stars ? "Stars holen" : "großzügig"}: Top ${zustand.gehaltsRahmenZielRang}`,
      detail: `Im Budget-Gespräch vereinbart: ${stars ? "10" : "5"} % mehr Gehaltstopf. Verfehlt das Team das Ziel, kostet es zusätzlich ${stars ? "0,2" : "0,1"} Vertrauen. Kein Geldabzug.`,
      targetValue: `Top ${zustand.gehaltsRahmenZielRang}`,
      currentValue: rank ?? "offen",
      status,
      boardConfidenceDelta: status === "failed" ? (stars ? -0.2 : -0.1) : 0,
      source: "vorstand_budget_gespraech",
    });
  }
  // BUDGET-HEBEL: Investitionen: der gebundene Betrag soll in Arena und Gebaeude fliessen (+ / − 0,10 bis 0,20 am Saisonende). Das Geld bleibt sonst in der Kasse.
  if ((zustand.investitionAnteil ?? 0) > 0 && (zustand.investitionBetrag ?? 0) > 0) {
    const betrag = zustand.investitionBetrag ?? 0;
    const ausgegeben = (input.gameState.seasonState?.facilityEvents ?? [])
      .filter((ev) => ev.seasonId === input.gameState.season.id && ev.teamId === input.team.teamId && Number.isFinite(ev.cost))
      .reduce((x, ev) => x + ev.cost, 0);
    const aus = getRemainingMatchdays(input.gameState) === 0;
    const geschafft = ausgegeben + 1e-9 >= betrag;
    const status: TeamSeasonObjectiveStatus = geschafft ? "completed" : aus ? "failed" : "open";
    const folge = (zustand.investitionAnteil ?? 0) >= 0.15 ? 0.2 : (zustand.investitionAnteil ?? 0) >= 0.1 ? 0.15 : 0.1;
    drafts.push({
      objectiveId: "vorstand-budget-investition",
      category: "finance",
      label: `Investiert: ${betrag.toFixed(1).replace(".", ",")} C in Arena und Gebäude`,
      detail: `Im Budget-Gespräch vereinbart: ${Math.round(investitionAnteilWirksam(input.gameState, zustand.investitionAnteil ?? 0) * 100)} % des Transfertopfs sind für Arena und Gebäude gebunden. Bis Saisonende investiert bringt +${folge.toFixed(2)} Vertrauen, nicht investiert kostet ${folge.toFixed(2)}. Das Geld bleibt in der Kasse; keine Geldstrafe.`,
      targetValue: `${betrag.toFixed(1)} C`,
      currentValue: `${ausgegeben.toFixed(1)} C`,
      status,
      boardConfidenceDelta: status === "completed" ? folge : status === "failed" ? -folge : 0,
      source: "vorstand_budget_gespraech",
    });
  }
  if ((zustand.ruecklageVoll || zustand.ruecklageStufe) && !karte) {
    drafts.push({
      objectiveId: "vorstand-budget-ruecklage-voll",
      category: "finance",
      label: zustand.ruecklageStufe === "eisern" ? "Rücklage eisern gehalten" : "Rücklage voll gehalten",
      detail: `Im Budget-Gespräch zugesagt: ${zustand.ruecklageStufe === "eisern" ? "mehr als die volle Rücklage" : "die volle Rücklage"}. Der Vorstand honoriert es mit +${zustand.ruecklageStufe === "eisern" ? "0,3" : "0,2"} Vertrauen bei der nächsten Festlegung.`,
      targetValue: "Rücklage voll",
      // Der Stand zeigt die echte Kasse: ist sie leer, ist nichts „voll“.
      currentValue: (input.team.cash ?? 0) > 0 ? "voll" : `Kasse ${(input.team.cash ?? 0).toFixed(1).replace(".", ",")} C`,
      status: (input.team.cash ?? 0) > 0 ? "open" : "at_risk",
      boardConfidenceDelta: zustand.ruecklageStufe === "eisern" ? 0.3 : 0.2,
      source: "vorstand_budget_gespraech",
    });
  }
  if (zustand.vertrauensKosten > 0) {
    drafts.push({
      objectiveId: "vorstand-ruecklage-angezapft",
      category: "finance",
      label: "Rücklage angezapft",
      detail: `${zustand.ruecklageAngezapft.toFixed(1)} C aus der Rücklage freigegeben. Der Vorstand merkt es sich: Vertrauen -${zustand.vertrauensKosten.toFixed(2)}.`,
      targetValue: "Rücklage halten",
      currentValue: "angezapft",
      status: "failed",
      boardConfidenceDelta: -zustand.vertrauensKosten,
      source: "vorstand_ruecklage_angezapft",
    });
  }
  return drafts;
}

function buildTeamObjectives(input: {
  /** VORSTAND_ZIEL_POOL: alle 20 Pool-Ziele bauen (Zieltausch); sonst nur die vergebenen. */
  vollerPool?: boolean;
  gameState: GameState;
  team: Team;
  row: TeamManagementSnapshotRow;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
}): TeamObjectiveGeneration {
  const { gameState, team, row, rowsByTeamId, identity, profile } = input;
  const boardV2 = isBoardObjectivesV2Enabled();
  const previousSeasonBoard = gameState.seasonState.previousSeasonBoardConfidence?.[team.teamId] ?? null;
  const storedBoard = gameState.seasonState.boardConfidence?.[team.teamId] ?? null;
  const disposition = boardV2 ? resolveBoardDisposition({ identity, previousSeasonBoard }) : null;
  const sportTarget = boardV2
    ? getSportTargetV2({ identity, teamId: team.teamId, rowsByTeamId, ambition01: disposition?.ambition, gameState })
    : getSportTarget({ team, identity, profile, row, rowsByTeamId, gameState, ppTeamFaktor: ppSkalaUmrechnung(gameState).teamSaison });
  // F4: dynamic slate size 3–5 from disposition ambition + last-known perceived pressure.
  const slateSize = disposition
    ? clamp(
        BOARD_V2_SLATE.minSize +
          Math.round(
            (BOARD_V2_SLATE.maxSize - BOARD_V2_SLATE.minSize) *
              (0.5 * disposition.ambition + 0.5 * ((storedBoard?.perceivedPressure ?? storedBoard?.pressure ?? 5) / 10)),
          ),
        BOARD_V2_SLATE.minSize,
        BOARD_V2_SLATE.maxSize,
      )
    : 4;
  const seasonNum = resolveSeasonNumberFromState(gameState) ?? 1;
  const isInitialSeason = seasonNum === 1;
  // Eine Quelle für „Hochrechnung oder Ergebnis" — beide cash-abhängigen Finanzziele lesen sie.
  const seasonIncomeBooked = hasSeasonIncomeBeenBooked(gameState);
  // C-C and high-profit teams have a transfer target that scales up over seasons.
  const isHighProfitTeam = team.shortCode === "C-C" || (profile?.bias.sellForProfitAggression ?? 0) >= 8;
  const transferProfitTarget = isHighProfitTeam
    ? (seasonNum <= 2 ? 10 : seasonNum === 3 ? 15 : 20)
    : 0;
  const transferObjective: ObjectiveDraft | null = isInitialSeason
    ? null
    : {
        objectiveId: "transfer-profit",
        category: "transfer",
        label: transferProfitTarget > 0 ? `Transfergewinn von ${transferProfitTarget}M erzielen` : "Transferbilanz stabil halten",
        targetValue: transferProfitTarget,
        currentValue: row.transferNet,
        status: statusForMin(row.transferNet, transferProfitTarget),
        rewardCash: transferProfitTarget > 0 ? 5 : undefined,
        penaltyCash: transferProfitTarget > 0 ? 3 : undefined,
        boardConfidenceDelta: (row.transferNet ?? 0) >= transferProfitTarget ? 0.35 : -0.35,
        source: "local_transfer_history",
      };
  // START_ZIELE (22.12.): Rang- und Bereichsziel stehen seit dem Anlegen fest; die kaderabhängigen Bereichsziele entfallen dann.
  const startZiel = startZielFuer(gameState, team.teamId);
  if (startZiel) sportTarget.rank = startZiel.rang;
  const alleDrafts: ObjectiveDraft[] = [
      {
        objectiveId: `sport-rank-${sportTarget.rank}`,
        category: "sport",
        label: sportTarget.label,
        targetValue: sportTarget.rank,
        currentValue: row.rank,
        status: statusForRank(row.rank, sportTarget.rank),
        rewardCash: sportTarget.rank <= rangSchwelleOben(4, rangRaumDesTeams(gameState, team.teamId)) ? 12 : 6,
        penaltyCash: sportTarget.rank <= rangSchwelleOben(4, rangRaumDesTeams(gameState, team.teamId)) ? 4 : 1,
        boardConfidenceDelta: statusForRank(row.rank, sportTarget.rank) === "completed" ? 0.8 : -0.6,
        rankTarget: true,
        source: "team_identity_ambition_current_rank",
      },
      getPreferredAxisObjective({ team, identity, profile, row }),
      getAxisRankObjective({ team, identity, profile, rowsByTeamId }),
      getAllRoundAxisObjective({ team, identity, profile, rowsByTeamId }),
      // From origin/main: richer board objective slate.
      // V2: die tatsächlich gewertete Slot-1-Sportvorgabe (expectation-rank) trägt jetzt den stärke-
      // kalibrierten V2-Zielrang (getSportTargetV2 mit BOARD_V2_CALIBRATION + Dispositions-Ambition)
      // statt des statischen identity.ambition-Ziels. Bisher wurde sportTarget nur in den stets
      // verworfenen sport-rank-* Draft eingebettet — die V2-Kalibrierung erreichte das gewertete Ziel nie.
      getExpectationRankObjective({
        team,
        identity,
        profile,
        row,
        rowsByTeamId,
        targetRankOverride: startZiel ? startZiel.rang : boardV2 ? sportTarget.rank : null,
        erwartungRangOverride: startZiel?.rangErwartung ?? null,
        verschiebung: vereinbarteZielVerschiebung(gameState, team.teamId),
        karte: ersetzendeKarte(gameState, team.teamId),
        gameState,
      }),
      getUpsetAvoidanceObjective({ team, identity, profile, row, rowsByTeamId, gameState }),
      getTransferSpendCeilingObjective({ team, identity, profile, row, rowsByTeamId, gameState }),
      getSignatureAxisWinObjective({ team, identity, profile, gameState }),
      // From the balancing branch: V2 replaces the tautological "cash > 0" with a real
      // net-transfer-balance goal; V1 keeps the plain cash-positive objective (so no duplicate with the
      // standalone cash-positive that origin/main added — this conditional subsumes it).
      boardV2
        ? getNetTransferBalanceObjective({ team, row, rowsByTeamId, profile, seasonNum, gameState })
        : {
            objectiveId: "finance-cash-positive",
            category: "finance",
            label: "Cash positiv halten",
            targetValue: "> 0",
            currentValue: row.cash,
            status: (row.cash ?? 0) >= 0 ? "completed" : "failed",
            penaltyCash: (row.cash ?? 0) < 0 ? 3 : undefined,
            boardConfidenceDelta: (row.cash ?? 0) >= 0 ? 0.4 : -1,
            source: "active_local_team_cash",
          },
      buildSalaryPressureObjective({ row, rowsByTeamId, identity, profile, settled: seasonIncomeBooked, gameState }),
      transferObjective,
      // From the balancing branch: V2 adds a composition-quality (non-reserve share) roster goal. The old
      // V1 "roster >= N" objective (getRosterTarget) was removed on origin/main, so V1 now has no roster
      // objective here — null is filtered out of the slate below.
      boardV2 ? getRosterQualityCompositionObjective({ gameState, team, identity }) : null,
      getFormColorObjective({ gameState, team, identity }),
      getNextMatchdayTop10Objective(gameState, team),
      getMatchdayMedalObjective({ gameState, team, identity, profile, rowsByTeamId }),
      getFacilityObjective(gameState, team, profile),
      getDevelopmentObjective(gameState, row, team),
      getTeamMoraleObjective({ gameState, team, identity, profile }),
      getPlayerTop20Objective({ gameState, team, identity, profile }),
      getPlayerTop50Objective({ gameState, team, identity, profile }),
      getTopPlayerObjective({ gameState, team, identity, profile }),
      getRebuildCashObjective({ team, row, rowsByTeamId, identity, profile, settled: seasonIncomeBooked, gameState }),
      getRivalryObjective({ gameState, team, row, rowsByTeamId }),
    ].filter((objective): objective is ObjectiveDraft => Boolean(objective));
  const candidateDrafts = startZiel ? alleDrafts.filter((draft) => !/^(sport-axis-|sport-signature-wins)/.test(draft.objectiveId)) : alleDrafts;
  const poolRegel = vorstandZielPoolFuer(gameState) === "neu";
  // Office 21.11: neue Zielarten des Vorstands (Lieblingsspieler, Vertragslaufzeiten). Sie kommen ZUSAETZLICH zum kompakten Slate
  // (wie die Sponsor- und Budget-Ziele), damit die bestehende Auswahl und die KI-Neigung unveraendert bleiben; bei der Auswahl
  // der uebrigen Ziele werden sie gegen Widersprueche geprueft.
  // Unter dem Ziel-Pool sind Bereichsziel, Leistungstraeger und Staffeln Pool-Ziele und kommen nicht zusaetzlich.
  const festeVorstandZiele = poolRegel
    ? []
    : [
        startZiel ? getBereichZielMitTausch({ gameState, team, ziel: startZiel, rowsByTeamId }) : null,
        baueLieblingsspielerZiel(gameState, team.teamId),
        baueVertragslaufzeitZiel(gameState, team.teamId),
      ].filter((ziel): ziel is ObjectiveDraft => Boolean(ziel));
  const objectiveDrafts = selectBoardObjectiveDrafts({
    identity,
    profile,
    slateSize,
    objectives: candidateDrafts,
    kontext: { kaderUnterSoll: kaderUnterSoll(gameState, team.teamId) },
    festeZiele: festeVorstandZiele,
  });
  const sponsorRoh = buildSponsorObjectiveDrafts({ gameState, team, row });
  // Unter dem Ziel-Pool zaehlt fuers Vertrauen nur das gebuendelte Sponsor-Ziel; die Vertragsziele bleiben Geld und Anzeige.
  const sponsorDrafts = poolRegel ? sponsorRoh.map((d) => ({ ...d, boardConfidenceDelta: 0, optional: true })) : sponsorRoh;
  const zielPool = poolRegel
    ? baueZielPool({ gameState, team, identity, profile, rowsByTeamId, startZiel, alleDrafts, sponsorZiele: sponsorRoh, vollerPool: input.vollerPool === true })
    : null;

  // For human-controlled teams: if board confidence fell below 5.0 last season,
  // the board cuts the budget at season end. This prevents riskless eco rounds.
  const boardConfidencePenaltyDraft = ((): ObjectiveDraft | null => {
    const storedConfidence = gameState.seasonState.boardConfidence?.[team.teamId]?.value ?? null;
    if (storedConfidence == null) return null;
    // Ist das Ziel einmal vergeben, wird es weiter nachgerechnet: sonst bleibt es mit dem alten Wert als „verfehlt“ stehen,
    // obwohl das Vertrauen längst wieder über der Marke liegt (22.12.).
    const vergeben = (gameState.seasonState.teamSeasonObjectives ?? []).some(
      (o) => o.seasonId === gameState.season.id && o.teamId === team.teamId && o.objectiveId === "board-confidence-budget-cut",
    );
    if (!vergeben && (!team.humanControlled || isInitialSeason || storedConfidence >= 5.0)) return null;
    const erfuellt = storedConfidence >= 5.0;
    const vertrauenText = storedConfidence.toFixed(1).replace(".", ",");
    return {
      objectiveId: "board-confidence-budget-cut",
      category: "finance",
      label: "Vorstandsvertrauen wiederherstellen",
      detail: erfuellt
        ? `Vertrauen ${vertrauenText}, Ziel mindestens 5: erreicht.`
        : `Vertrauen ${vertrauenText}, Ziel mindestens 5. Fehlgeschlagene Saisonziele haben das Vertrauen des Vorstands geschwächt.`,
      // Chris 18.11.: der Vorstand verhaengt keine Geldstrafen. Bei geschwaechtem Vertrauen gibt er weniger Budget frei
      // (Quote, siehe `resolveVorstandFreigabe`); das Geld bleibt auf dem Konto.
      actionHint: erfuellt
        ? "Das Vertrauen des Vorstands ist zurück."
        : "Der Vorstand gibt weniger Budget frei, solange das Vertrauen niedrig ist. Erfülle deine Saisonziele, um es zurückzuholen.",
      targetValue: 5.0,
      currentValue: storedConfidence,
      status: erfuellt ? "completed" : "failed",
      boardConfidenceDelta: 0,
      source: "human_board_confidence_penalty",
    };
  })();

  // `rankTarget` ist reine Vergabe-Information (welche Ziele um das eine verbindliche Rang-Ziel
  // konkurrieren) und wandert nicht in den Spielstand — dort zählt nur noch `optional`.
  const toRecord = (drafts: ObjectiveDraft[]): TeamSeasonObjectiveRecord[] =>
    drafts.map(({ rankTarget: _rankTarget, ...objective }) => ({
      seasonId: gameState.season.id,
      teamId: team.teamId,
      source: objective.source ?? "board_objective_generator_v1",
      ...objective,
    }));

  // Ereignis-Zugänge: der Sponsor-Spiegel entsteht mit der Unterschrift, die Budget-Kürzung mit dem
  // Vorstandsvertrauen unter 5,0. Nur diese beiden dürfen einem laufenden Bestand noch zuwachsen —
  // alles andere würde den Slate über die Saison aufblähen.
  const eventDrafts = [
    ...(boardConfidencePenaltyDraft ? [boardConfidencePenaltyDraft] : []),
    ...sponsorDrafts,
    ...buildVorstandBudgetObjectiveDrafts({ gameState, team, row, rowsByTeamId }),
    ...buildSommerUrteilDrafts({ gameState, team, row }),
    ...festeVorstandZiele,
    // Unter dem Ziel-Pool stehen die Ersatz- und Zusatzziele im Pool.
    ...baueGespraechZusageZiele(gameState, team.teamId, row.rank ?? null, zielPool ? [...zielPool.pool, ...candidateDrafts] : candidateDrafts),
    // TRANSFER-BILANZ (07.12.): die gebuchte Wirkung der Halbzeit- bzw. Schlussbilanz auf das Vertrauen (kein Ziel, das man verfehlt: status bleibt open).
    ...((): ObjectiveDraft[] => {
      const bilanz = transferBilanzZielEntwurf(gameState, team.teamId);
      return bilanz ? [bilanz] : [];
    })(),
  ];

  if (zielPool) {
    const bekannt = new Set(zielPool.pool.map((d) => d.objectiveId));
    return {
      sponsorErsatz: zielPool.sponsorErsatz ? toRecord([zielPool.sponsorErsatz])[0]! : null,
      slate: toRecord([...zielPool.slate, ...eventDrafts]),
      pool: toRecord([...zielPool.pool, ...alleDrafts.filter((d) => !bekannt.has(d.objectiveId)), ...eventDrafts]),
      eventAdditions: toRecord(eventDrafts),
    };
  }

  return {
    slate: toRecord([...objectiveDrafts, ...eventDrafts]),
    pool: toRecord([...candidateDrafts, ...eventDrafts]),
    eventAdditions: toRecord(eventDrafts),
  };
}

/**
 * VORSTAND_ZIEL_POOL (27.12.): Saisonziel plus 5 aus dem Pool. Bei der Vergabe werden alle baubaren Stellen gebaut und gewogen; danach nur noch
 * die vergebenen (Bewertung), ausser der Zieltausch will den vollen Pool.
 */
function baueZielPool(input: {
  gameState: GameState;
  team: Team;
  identity: TeamIdentity | null;
  profile: TeamStrategyProfile | null;
  rowsByTeamId: Map<string, TeamManagementSnapshotRow>;
  startZiel: ReturnType<typeof startZielFuer>;
  alleDrafts: ObjectiveDraft[];
  sponsorZiele: ObjectiveDraft[];
  vollerPool: boolean;
}): { slate: ObjectiveDraft[]; pool: ObjectiveDraft[]; sponsorErsatz: ObjectiveDraft | null } {
  const { gameState, team, identity, profile, rowsByTeamId, startZiel, alleDrafts, sponsorZiele } = input;
  const vergeben = new Set(
    (gameState.seasonState.teamSeasonObjectives ?? [])
      .filter((o) => o.seasonId === gameState.season.id && o.teamId === team.teamId)
      .map(zielPoolKeyVon)
      .filter((k): k is ZielPoolKey => k != null),
  );
  const vergabe = vergeben.size === 0;
  // Ein im Gespräch übernommenes Zusatzziel muss weiter gerechnet werden, auch wenn es nicht zu den sechs gehört.
  const zusatz = new Set(
    lesVorstandGespraech(gameState, team.teamId)
      .zusagen.map((z) => (z.zielId ? zielPoolKeyVon({ objectiveId: z.zielId }) : null))
      .filter((k): k is ZielPoolKey => k != null),
  );
  const bauer = (key: ZielPoolKey): ObjectiveDraft | null => {
    switch (key) {
      case "erwartung":
        return alleDrafts.find((d) => d.objectiveId === "expectation-rank") ?? null;
      case "staerke":
        return startZiel ? getBereichZielMitTausch({ gameState, team, ziel: startZiel, rowsByTeamId }) : getAxisRankObjective({ team, identity, profile, rowsByTeamId });
      case "blamagen":
        return alleDrafts.find((d) => d.objectiveId === "sport-upset-avoidance") ?? null;
      case "stimmung":
        return alleDrafts.find((d) => d.objectiveId === "morale-team-average") ?? null;
      case "halten":
        return baueLieblingsspielerZiel(gameState, team.teamId, true);
      case "staffeln":
        return baueVertragslaufzeitZiel(gameState, team.teamId, true);
      default:
        return bauePoolZiel(gameState, team.teamId, key, sponsorZiele);
    }
  };
  // SPONSOR_ZIEL_TAUSCH: der unterschriebene Vertrag stellt kein Ziel. Dann kommt das Ziel nicht neu dazu, ein vergebenes wird ersetzt.
  const ohneSponsorziel =
    sponsorZielTauschFuer(gameState) === "neu" && (vergabe || vergeben.has("sponsor")) && sponsorVertragOhneZiel(gameState, team.teamId, sponsorZiele);
  const tauschen = ohneSponsorziel && vergeben.has("sponsor") && !zusatz.has("sponsor");
  const gebaut = new Map<ZielPoolKey, ObjectiveDraft>();
  for (const key of ZIEL_POOL_KEYS) {
    if (!(vergabe || input.vollerPool || tauschen || vergeben.has(key) || zusatz.has(key))) continue;
    if (key === "sponsor" && ohneSponsorziel && !vergeben.has(key) && !zusatz.has(key)) continue;
    // Die Lage entscheidet nur, ob ein Ziel NEU kommen darf; ein vergebenes wird immer weiter gerechnet.
    if (!vergeben.has(key) && !zusatz.has(key) && key !== "erwartung" && !(key === "staerke" && startZiel) && !zielPoolLage(gameState, team.teamId, key)) continue;
    const draft = bauer(key);
    if (draft) gebaut.set(key, draft);
  }
  const wahl = vergabe ? waehleZielPool(gameState, team.teamId, new Set(gebaut.keys())) : [];
  const slate = [gebaut.get("erwartung"), ...wahl.map((k) => gebaut.get(k))].filter((d): d is ObjectiveDraft => Boolean(d));
  let sponsorErsatz: ObjectiveDraft | null = null;
  if (tauschen) {
    const uebrige = [...vergeben].filter((k) => k !== "sponsor");
    const kandidaten = new Set([...gebaut.keys()].filter((k) => k !== "sponsor"));
    const naechster = [...waehleZielPool(gameState, team.teamId, kandidaten), ...kandidaten].find(
      (k) => k !== "erwartung" && !vergeben.has(k) && zielPoolPasst(uebrige, k),
    );
    sponsorErsatz = (naechster && gebaut.get(naechster)) || null;
  }
  return { slate, pool: [...gebaut.values()], sponsorErsatz };
}

/**
 * Zwei Ziel-Familien tragen eine BEWEGLICHE Zielmarke in ihrer Kennung: `sport-rank-<rang>` und
 * `sport-axis-rank-<achse>-top-<rang>`. Der Zielrang wird bei jedem Refresh neu kalibriert — steigt
 * ein Team von Rang 5 auf Rang 10, heißt dasselbe Ziel plötzlich anders. Für den Merge war das ein
 * fremdes Ziel: das alte fiel weg, ein neues kam hinzu (am Abbild gemessen:
 * `T-G|sport-axis-rank-pow-top-5` → `sport-axis-rank-pow-top-10`, ein verfehltes Ziel mit
 * 2 C Strafe). Deshalb wird zusätzlich über das Familien-Präfix gematcht; die gespeicherte Kennung
 * bleibt die bei der Vergabe geschriebene, Zielmarke und Label werden erneuert.
 */
function objectiveFamilyPrefix(objectiveId: string): string | null {
  if (/^sport-rank-\d+$/.test(objectiveId)) return "sport-rank-";
  const axisRank = /^(sport-axis-rank-[a-z]+-top-)\d+$/.exec(objectiveId);
  if (axisRank) return axisRank[1];
  return null;
}

const SPONSOR_CHOICE_PENDING_SOURCE = "sponsor_v2_choice_pending";
const SPONSOR_CONTRACT_SOURCE = "sponsor_v2_contract";
/** Quelle des Saisonziels, wenn „Alles auf eine Karte“ es ersetzt hat: sperrt zugleich den Tausch (`istZielTauschbar`). */
export const ALLES_KARTE_ZIEL_SOURCE = "vorstand_alles_auf_eine_karte";

/** Getauschte Latte, dazu das danach Vereinbarte: beim Saisonziel wandert die Marke um die Differenz zum Stand beim Tausch. */
function latteNachVereinbarung(gameState: GameState, teamId: string, stored: TeamSeasonObjectiveRecord, generated: TeamSeasonObjectiveRecord) {
  const l = stored.lattenTausch!;
  const getauscht = { ...wendeLatteAn(stored, generated), label: stored.label, detail: stored.detail ?? null, lattenTausch: l };
  if (stored.objectiveId !== "expectation-rank") return getauscht;
  const jetzt = vereinbarteZielVerschiebung(gameState, teamId);
  const delta = jetzt - (l.verschiebung ?? 0);
  const marke = Math.max(1, Math.min(ligaGroesseVon(gameState, teamId), l.marke + delta));
  const vorstandRang = jetzt ? marke - jetzt : undefined;
  if (!delta && !stored.label.startsWith("Vereinbartes Saisonziel")) return { ...getauscht, vorstandRang };
  return {
    ...wendeLatteAn({ ...stored, lattenTausch: { ...l, marke } }, generated),
    label: `Vereinbartes Saisonziel (Top ${marke})`,
    detail: `Mit dem Vorstand vereinbart: unter die besten ${marke}.`,
    lattenTausch: l,
    vorstandRang,
  };
}

function mergeStoredTeamObjectives(input: {
  gameState: GameState;
  teamId: string;
  generation: TeamObjectiveGeneration;
}) {
  const stored = (input.gameState.seasonState.teamSeasonObjectives ?? []).filter(
    (objective) => objective.seasonId === input.gameState.season.id && objective.teamId === input.teamId,
  );
  // ERSTE VERGABE: noch kein Bestand für diese Saison — der Vorstand stellt seinen Slate.
  // `stored.length === 0` und nicht `stored ?? []`: eine LEERE Liste ist nicht nullish, ein `??`
  // hätte hier nie gegriffen.
  if (stored.length === 0) {
    return input.generation.slate;
  }

  // BEWERTUNG eines laufenden Bestands: gegen den vollen Kandidaten-Pool, nicht gegen den Slate.
  const generated = input.generation.pool;
  const generatedById = new Map(generated.map((objective) => [objective.objectiveId, objective] as const));
  const generatedByFamily = new Map<string, TeamSeasonObjectiveRecord>();
  for (const objective of generated) {
    const family = objectiveFamilyPrefix(objective.objectiveId);
    if (family && !generatedByFamily.has(family)) generatedByFamily.set(family, objective);
  }
  const merged: TeamSeasonObjectiveRecord[] = [];
  const appendObjectiveSource = (source: string | null | undefined, nextSource: string) =>
    Array.from(new Set([...(source ?? "").split("+"), nextSource].map((entry) => entry.trim()).filter(Boolean))).join("+");
  const splitObjectiveSource = (source: string | null | undefined) =>
    (source ?? "").split("+").map((entry) => entry.trim()).filter(Boolean);
  // Labels, die der Generator selbst geschrieben hat, tragen die Zielmarke im Text ("Übertreffe die
  // Erwartung (Top 25)"). Zielmarke und Status werden hier bei jedem Refresh neu gerechnet — das
  // eingefrorene Label blieb dagegen stehen. Nach einer Neukalibrierung zeigte die Oberfläche darum
  // eine Marke an, gegen die längst nicht mehr gewertet wird: Endrang 21 unter dem Label "Top 25" und
  // trotzdem "verfehlt", weil real gegen "Top 10" gewertet wurde. Anzeige und Auswertung müssen
  // dieselbe Marke nennen, also wird ein Generator-Label zusammen mit seiner Zielmarke erneuert.
  // Fremde, im Spielstand hinterlegte Labels (eigene Board-Aufträge, andere Quelle) bleiben unangetastet.
  const isGeneratorAuthoredLabel = (
    storedObjective: TeamSeasonObjectiveRecord,
    generatedObjective: TeamSeasonObjectiveRecord,
  ) => {
    if (!generatedObjective.source) return false;
    return splitObjectiveSource(storedObjective.source).includes(generatedObjective.source);
  };
  // Der Sponsor-Platzhalter ist kein Ziel, sondern eine Aufforderung („Sponsor-Vertrag wählen"). Mit
  // der Unterschrift ersetzen ihn die drei Vertrags-Komponenten — er wird also nicht eingefroren,
  // sondern zurückgezogen. Das ist der einzige definierte ABGANG; er kostet nichts (kein Reward,
  // keine Strafe).
  const sponsorContractSigned = generated.some((objective) =>
    splitObjectiveSource(objective.source).includes(SPONSOR_CONTRACT_SOURCE),
  );
  const isRetiredSponsorPlaceholder = (objective: TeamSeasonObjectiveRecord) =>
    sponsorContractSigned && splitObjectiveSource(objective.source).includes(SPONSOR_CHOICE_PENDING_SOURCE);

  for (const storedObjective of stored) {
    // SPONSOR_ZIEL_TAUSCH: an die Stelle des offenen Sponsorziels ohne Vertragsziel tritt das naechste passende.
    const ersatz = input.generation.sponsorErsatz;
    if (ersatz && zielPoolKeyVon(storedObjective) === "sponsor" && storedObjective.status !== "completed" && storedObjective.status !== "failed") {
      merged.push({ ...ersatz, ersetzt: { label: storedObjective.label, weil: "Dein Sponsorvertrag stellt kein Ziel." } });
      continue;
    }
    if (isRetiredSponsorPlaceholder(storedObjective) || istAbgeschaltetesScheinZiel(input.gameState, storedObjective)) {
      continue;
    }
    // EIN ZIEL: eine alte Zusatzwette, die eine neue Vereinbarung ersetzt hat, bleibt nicht als zweites Ziel stehen.
    if (
      (storedObjective.objectiveId === "vorstand-budget-ziel-tief" || storedObjective.objectiveId === GESPRAECH_ZIEL_HOCH_ID) &&
      vorstandEinZielAktivFuer(input.gameState) &&
      !generatedById.has(storedObjective.objectiveId)
    ) {
      continue;
    }
    const generatedObjective =
      generatedById.get(storedObjective.objectiveId) ??
      (() => {
        const family = objectiveFamilyPrefix(storedObjective.objectiveId);
        return family ? generatedByFamily.get(family) ?? null : null;
      })();

    // OHNE frischen Kandidaten: das Ziel bleibt mit seinem letzten Stand stehen. Früher warf ein
    // `continue` es hier weg — samt Reward eines längst ERFÜLLTEN Ziels. Ein einmal vergebenes Ziel
    // bleibt bis zur Abrechnung bestehen; dass es gerade nicht nachgerechnet werden kann, steht als
    // `status_stale` im Audit, statt still zu verschwinden.
    if (!generatedObjective) {
      merged.push({
        ...storedObjective,
        source: appendObjectiveSource(storedObjective.source, "status_stale"),
      });
      continue;
    }

    // Die Herabstufung zum Zusatzziel ist eine Entscheidung der VERGABE (siehe
    // `demoteExtraRankTargets`) und wird deshalb aus dem gespeicherten Stand übernommen, nicht neu
    // gefällt: der Kandidaten-Pool durchläuft die Auswahl gar nicht. Ohne diese Übernahme bekäme ein
    // einmal herabgestuftes Rang-Ziel seine Strafe zurück.
    const optional = storedObjective.optional === true;
    // „Alles auf eine Karte“ IST das Saisonziel: Name, Marke, Lohn, Strafe und Quelle kommen von der Karte, auch nach einem Zieltausch.
    const karteZiel = generatedObjective.source === ALLES_KARTE_ZIEL_SOURCE;
    const generatedLabel = karteZiel || isGeneratorAuthoredLabel(storedObjective, generatedObjective)
      ? generatedObjective.label || storedObjective.label
      : storedObjective.label || generatedObjective.label;

    merged.push({
      ...storedObjective,
      // Die Kennung bleibt die bei der Vergabe geschriebene — auch wenn der Pool-Treffer über das
      // Familien-Präfix kam und heute eine andere Zielmarke im Namen trägt.
      objectiveId: storedObjective.objectiveId,
      label: optional && !generatedLabel.endsWith(" (optional)") ? `${generatedLabel} (optional)` : generatedLabel,
      targetValue: generatedObjective.targetValue,
      rewardCash: generatedObjective.rewardCash,
      // Keine Geldstrafen (Chris 18.11.): `penaltyCash` ist ein totes Altfeld und wird nicht mehr fortgeschrieben. Nur die
      // Sponsor-Spiegelziele tragen den Malus ihres Vertrags weiter (andere Quelle, gebucht im Sponsor-Settlement).
      penaltyCash: (generatedObjective.source ?? "").includes("sponsor_v2") && !optional ? generatedObjective.penaltyCash : undefined,
      detail: generatedObjective.detail ?? storedObjective.detail ?? null,
      actionHint: generatedObjective.actionHint ?? storedObjective.actionHint ?? null,
      ...(generatedObjective.poolTipp ? { poolTipp: generatedObjective.poolTipp } : {}),
      ...(generatedObjective.poolStand ? { poolStand: generatedObjective.poolStand } : {}),
      currentValue: generatedObjective.currentValue,
      status: generatedObjective.status,
      boardConfidenceDelta: optional
        ? Math.max(0, generatedObjective.boardConfidenceDelta ?? 0)
        : generatedObjective.boardConfidenceDelta,
      optional: storedObjective.optional,
      // „Hochrechnung" ist dagegen ein Stand, kein Vergabe-Entscheid: der eingefrorene Wert stammt
      // aus einem Moment, in dem die Einnahmen noch nicht gebucht waren. Bliebe er stehen, trüge das
      // Ziel den Hinweis auch noch in der Abrechnung, in der es längst feststeht.
      provisional: generatedObjective.provisional,
      vorstandRang: generatedObjective.vorstandRang,
      source: appendObjectiveSource(karteZiel ? ALLES_KARTE_ZIEL_SOURCE : storedObjective.source, "status_refresh"),
      // VORSTAND_GESPRAECH_REGEL „neu": im Gespraech auf eine andere Latte getauscht. Marke, Status und Vertrauenswirkung rechnen
      // gegen die getauschte Marke (Stand kommt weiter vom Generator); Label und Text bleiben die beim Tausch geschriebenen.
      // Unter der Karte bleibt `lattenTausch` nur als Gedaechtnis (`getauschtesRangZiel`) stehen und ueberschreibt nichts.
      ...(storedObjective.lattenTausch && !karteZiel ? latteNachVereinbarung(input.gameState, input.teamId, storedObjective, generatedObjective) : {}),
      ...(karteZiel ? { ersetzt: undefined } : {}),
    });
  }

  // ZUGANG nur über die definierten Ereignisse. Der volle Pool darf hier NICHT einfließen, sonst
  // wüchse der Slate bei jedem Refresh um alle nicht gewählten Kandidaten.
  const vorhandeneIds = new Set(merged.map((objective) => objective.objectiveId));
  return [
    ...merged,
    ...input.generation.eventAdditions.filter((objective) => !vorhandeneIds.has(objective.objectiveId)),
  ];
}

/**
 * Wirkungen, die erst mit der Saisonabrechnung zaehlen (Zusage „Vertrauen einsetzen" und Budget-Gespraech). Davor sind sie nur
 * angekuendigt, danach stecken sie im gerechneten Wert, genau einmal.
 */
const ERST_BEI_ABRECHNUNG = new Set<string>([
  GESPRAECH_VERTRAUEN_ID,
  "vorstand-budget-ziel-tief",
  "vorstand-budget-ruecklage-voll",
  "vorstand-budget-gehaltsrahmen",
  "vorstand-budget-investition",
  // „Rücklage angezapft“: die Kosten wirken „bei der nächsten Festlegung“, so sagt es die Meldung und so zeigt es die Vorschau.
  "vorstand-ruecklage-angezapft",
]);

/** Welche Ziele schon während der Saison im Vertrauen stecken (dieselbe Liste wie oben, fuer die Anzeige). */
export function zaehltInsLaufendeVertrauen(objectiveId: string): boolean {
  return !wirdErstBeiAbrechnungGewertet(objectiveId);
}

/** Zusagen aus den Vorstandsgespraechen und vom Verhandlungstisch zaehlen erst mit der Abrechnung. */
function wirdErstBeiAbrechnungGewertet(objectiveId: string): boolean {
  return ERST_BEI_ABRECHNUNG.has(objectiveId) || objectiveId.startsWith("vorstand-tisch-");
}

export function calculateBoardConfidence(input: {
  teamId: string;
  identity: TeamIdentity | null;
  objectives: TeamSeasonObjectiveRecord[];
  storedBoard?: TeamBoardConfidenceRecord | null;
  previousSeasonBoard?: TeamBoardConfidenceRecord | null;
  gmChangedThisSeason?: boolean;
  neutralPreseasonBoard?: boolean;
  /**
   * Season 1 (no prior board record): every team starts at the neutral DEFAULT_BOARD_RATING (5/10)
   * instead of its identity.boardConfidence. Board trust is then earned through performance via the
   * objective deltas below. Only applies when there is no carried previous-season board value.
   */
  initialSeason?: boolean;
  /** Slice 4 (F2): team captain's leadership score; dampens perceivedPressure under V2. */
  captainLeadershipScore?: number | null;
  /** KAPITAENS-PROFIL: Daempfung aus „Draht zum Vorstand“ (`kapitaensVorstandsDaempfung`); gesetzt = gilt statt des Fuehrungswerts. */
  captainDampProfil?: number | null;
  /** EREIGNISSE (22.12.): Vertrauens-Punkte aus beantworteten Ereignis-Briefen dieser Saison. */
  ereignisPunkte?: number | null;
  /** Die Vorstandsziele dieser Saison sind abgerechnet: auch die erst dann faelligen Wirkungen zaehlen. */
  abgerechnet?: boolean;
}): TeamBoardConfidenceRecord {
  const boardV2 = isBoardObjectivesV2Enabled();
  if (input.neutralPreseasonBoard) {
    return {
      teamId: input.teamId,
      value: DEFAULT_BOARD_RATING,
      pressure: DEFAULT_BOARD_RATING,
      warnings: [],
      ...(boardV2 ? { perceivedPressure: DEFAULT_BOARD_RATING, pressureMomentum: 0 } : {}),
    };
  }
  const identitySeed = normalizeBoardConfidence(input.identity?.boardConfidence ?? input.storedBoard?.value ?? null);
  const prev = input.previousSeasonBoard?.value ?? null;
  let base: number;
  if (input.initialSeason && prev == null) {
    // S1-for-all: uniform neutral start (5/10) regardless of identity.boardConfidence. The objective
    // deltas below still move it within the season, so the opening rating is neutral but not frozen.
    base = DEFAULT_BOARD_RATING;
  } else if (prev != null && !input.gmChangedThisSeason) {
    // Same GM: carry over last season's final confidence, blended slightly toward the
    // identity seed to prevent permanent drift away from the team's natural level.
    base = roundValue(prev * 0.8 + identitySeed * 0.2, 1);
  } else if (prev != null && input.gmChangedThisSeason) {
    // New GM: reset toward identity seed with a small honeymoon boost (+0.5, capped at 10).
    base = Math.min(identitySeed + 0.5, 10);
  } else {
    base = identitySeed;
  }
  // Zusagen aus den Vorstandsgespraechen wirken erst mit der Abrechnung (`ERST_BEI_ABRECHNUNG`), nicht sofort.
  const delta = input.objectives.reduce(
    (sum, objective) => sum + (!input.abgerechnet && !zaehltInsLaufendeVertrauen(objective.objectiveId) ? 0 : objective.boardConfidenceDelta ?? 0),
    0,
  ) + (input.ereignisPunkte ?? 0);
  // Optionale Zusatzziele (herabgestufte Rang-Ziele) erzeugen keinen Druck: Der Vorstand hat sie
  // nicht verlangt, also darf ihr Verfehlen weder Vertrauen kosten noch die Pressure hochtreiben.
  const bindingObjectives = input.objectives.filter((objective) => !objective.optional);
  const failed = bindingObjectives.filter((objective) => objective.status === "failed").length;
  const atRisk = bindingObjectives.filter((objective) => objective.status === "at_risk").length;
  const value = roundValue(clamp(base + delta, 1, 10), 1);
  const pressure = roundValue(clamp(11 - value + failed * 0.8 + atRisk * 0.35, 1, 10), 1);

  // V2 perceived-pressure layer: momentum-smoothed pressure minus a patience damp derived from the
  // board's temperament. Goals never move; only the *felt* pressure has its own (laggier) dynamics.
  // Slice 3 makes `patience` dynamic (disposition); here it's an identity-temperament proxy.
  let perceivedPressure: number | undefined;
  let pressureMomentum: number | undefined;
  if (boardV2) {
    const rawGap = failed * 0.8 + atRisk * 0.35;
    const prevMomentum = input.storedBoard?.pressureMomentum ?? rawGap;
    pressureMomentum = roundValue(0.6 * prevMomentum + 0.4 * rawGap, 2);
    // Slice 3 (F1): patience is now the dynamic disposition value — disappointment (low carried board
    // value) lowers it, so a struggling team's board escalates pressure faster.
    const patience = resolveBoardDisposition({ identity: input.identity, previousSeasonBoard: input.previousSeasonBoard }).patience;
    const patienceDamp = 2.5 * patience;
    // Slice 4 (F2): a strong captain absorbs pressure — lowers perceivedPressure (and thereby GM-firing
    // risk + AI panic, which read it). Goals are untouched.
    // KAPITAENS-PROFIL (07.12.): mit Regel "profil" kommt die Daempfung aus „Draht zum Vorstand“ (0,4 je Stufe, −0,8 … +2,0); ein Skandal-
    // Kapitaen macht den Vorstand nervoeser (negativ). Keine Geldstrafe, keine Sperre. Mit "alt" wie bisher aus dem Fuehrungswert.
    const captainDamp =
      typeof input.captainDampProfil === "number"
        ? clamp(input.captainDampProfil, -BOARD_V2_CAPTAIN.maxDamp, BOARD_V2_CAPTAIN.maxDamp)
        : clamp((input.captainLeadershipScore ?? 0) / BOARD_V2_CAPTAIN.leadershipDivisor, 0, BOARD_V2_CAPTAIN.maxDamp);
    perceivedPressure = roundValue(clamp(11 - value + pressureMomentum - patienceDamp - captainDamp, 1, 10), 1);
  }

  const effectivePressure = perceivedPressure ?? pressure;
  const warnings = [
    input.storedBoard ? "board_confidence_source_saved_state" : null,
    failed > 0 ? "board_objectives_failed" : null,
    atRisk > 0 ? "board_objectives_at_risk" : null,
    effectivePressure >= 8 ? "high_board_pressure" : null,
  ].filter((warning): warning is string => Boolean(warning));

  return {
    teamId: input.teamId,
    value,
    pressure,
    warnings,
    ...(boardV2 ? { perceivedPressure, pressureMomentum } : {}),
  };
}

function hasRosterObjectiveRisk(_objectives: TeamSeasonObjectiveRecord[]) {
  // The dedicated "roster-optimum" board objective was removed, so roster size is
  // treated as on target and there is no remaining objective that signals
  // roster-size risk. This keeps buildAiBias's roster-urgency logic unaffected.
  return false;
}

function buildAiBias(input: {
  teamId: string;
  objectives: TeamSeasonObjectiveRecord[];
  board: TeamBoardConfidenceRecord;
}): TeamObjectiveAiBias {
  const hasFinanceRisk = input.objectives.some((objective) => objective.category === "finance" && objective.status !== "completed");
  const hasRosterRisk = hasRosterObjectiveRisk(input.objectives);
  const hasFacilityOpen = input.objectives.some((objective) => objective.category === "facility" && objective.status === "open");
  const hasDevelopmentOpen = input.objectives.some((objective) => objective.category === "development" && objective.status !== "completed");
  const hasMoraleRisk = input.objectives.some((objective) => objective.category === "morale" && objective.status !== "completed");
  const hasPlayerPeakNeed = input.objectives.some((objective) => objective.category === "player" && objective.status !== "completed");
  const hasMedalPushNeed = input.objectives.some((objective) => objective.objectiveId === "sport-matchday-medals" && objective.status !== "completed");
  const axisPriorities: Partial<Record<AxisKey, number>> = {};
  // Note: a "completed" axis objective still contributes a low, non-zero maintenance
  // priority (rather than being skipped entirely) so a team's identity-defining axis
  // remains visible in its AI bias even after the goal has been achieved.
  for (const objective of input.objectives) {
    const axisRankMatch = /^sport-axis-rank-(pow|spe|men|soc)-top-\d+$/.exec(objective.objectiveId);
    if (axisRankMatch?.[1]) {
      const axis = axisRankMatch[1] as AxisKey;
      const weight = objective.status === "failed" ? 0.95 : objective.status === "completed" ? 0.2 : 0.75;
      axisPriorities[axis] = Math.max(axisPriorities[axis] ?? 0, weight);
    }
    if (objective.objectiveId === "sport-axis-allround-tophalf") {
      const weight = objective.status === "failed" ? 0.45 : objective.status === "completed" ? 0.15 : 0.32;
      for (const axis of Object.keys(AXIS_OBJECTIVE_META) as AxisKey[]) {
        axisPriorities[axis] = Math.max(axisPriorities[axis] ?? 0, weight);
      }
    }
    const preferredAxisMatch = /^sport-axis-(pow|spe|men|soc)$/.exec(objective.objectiveId);
    if (preferredAxisMatch?.[1]) {
      const axis = preferredAxisMatch[1] as AxisKey;
      const weight = objective.status === "failed" ? 0.35 : objective.status === "completed" ? 0.1 : 0.22;
      axisPriorities[axis] = Math.max(axisPriorities[axis] ?? 0, weight);
    }
  }
  const hasAxisPushNeed = Object.values(axisPriorities).some((value) => (value ?? 0) >= 0.7);
  // V2: react to the perceived-pressure layer when present (falls back to raw pressure under V1).
  const pressureFactor = (input.board.perceivedPressure ?? input.board.pressure) / 10;
  const budgetConservatism = clamp((hasFinanceRisk ? 0.65 : 0.35) + pressureFactor * 0.15, 0, 1);
  const sellAggression = clamp((hasFinanceRisk ? 0.7 : 0.35) + pressureFactor * 0.25, 0, 1);
  const buyAggression = clamp(
    (hasRosterRisk ? 0.72 : 0.42) +
      pressureFactor * 0.12 +
      (hasPlayerPeakNeed ? 0.11 : 0) +
      (hasMedalPushNeed ? 0.08 : 0) -
      (hasFinanceRisk ? 0.18 : 0) +
      (hasAxisPushNeed ? 0.06 : 0),
    0,
    1,
  );

  return {
    teamId: input.teamId,
    // V2: exponiere die *gedämpfte* Wahrnehmungs-Pressure (Kapitän- und Dispositions-Dämpfung),
    // damit die vier AI-Panik-Gates dieselbe gefühlte Pressure sehen wie die Aggressions-Skalare
    // oben (~:1889). Fällt unter V1 auf die rohe Pressure zurück. Ziele bleiben unberührt.
    pressure: input.board.perceivedPressure ?? input.board.pressure,
    transferAggression: roundValue((sellAggression + buyAggression) / 2, 2),
    buyAggression: roundValue(buyAggression, 2),
    sellAggression: roundValue(sellAggression, 2),
    budgetConservatism: roundValue(budgetConservatism, 2),
    facilityPriority: hasFacilityOpen ? 0.75 : 0.25,
    developmentPriority: hasDevelopmentOpen || hasPlayerPeakNeed ? 0.7 : 0.3,
    moralePriority: hasMoraleRisk ? 0.8 : 0.25,
    rosterUrgency: hasRosterRisk || hasPlayerPeakNeed || hasMedalPushNeed || hasAxisPushNeed ? 0.8 : 0.25,
    axisPriorities,
    warnings: [
      hasFinanceRisk ? "objective_bias_finance_caution" : null,
      hasRosterRisk ? "objective_bias_roster_topup" : null,
      hasMoraleRisk ? "objective_bias_morale_repair" : null,
      hasPlayerPeakNeed ? "objective_bias_player_peak_needed" : null,
      hasMedalPushNeed ? "objective_bias_medal_push" : null,
      hasAxisPushNeed ? "objective_bias_axis_rank_push" : null,
      input.board.pressure >= 8 ? "objective_bias_high_pressure_aggression" : null,
    ].filter((warning): warning is string => Boolean(warning)),
  };
}

/** `nurTeamIds`: nur deren Ziele bauen (die Ligaraenge rechnen weiter ueber alle Teams); so ein Teilstand wird nicht gemerkt. */
export function buildTeamObjectiveOverview(gameState: GameState, nurTeamIds?: string[]): TeamObjectiveOverview {
  const cached = nurTeamIds ? undefined : TEAM_OBJECTIVE_OVERVIEW_CACHE.get(gameState);
  if (cached) {
    return cached;
  }
  // Reines Lesen EINES Stands: Marktwert-Stufen, Nachschlagetabellen und Punktetabelle einmal statt je Team.
  return mitRechenMerker(() => rechneTeamObjectiveOverview(gameState, nurTeamIds));
}

function rechneTeamObjectiveOverview(gameState: GameState, nurTeamIds?: string[]): TeamObjectiveOverview {
  const rows = buildTeamSeasonOverviewRows({ gameState });
  const rowsByTeamId = new Map(rows.map((row) => [row.teamId, row] as const));
  const objectives: TeamSeasonObjectiveRecord[] = [];
  const boardConfidence: Record<string, TeamBoardConfidenceRecord> = {};
  const aiBiasByTeamId: Record<string, TeamObjectiveAiBias> = {};
  const warnings: string[] = [];
  // Budget-Gespraech (23.11., Chris: „S1 auch mit Vertrauen aus Identitaet, nicht 100 %“): mit dem Stempel `toepfeS1` startet Saison 1
  // nicht mehr neutral bei 5, sondern beim Identitaets-Vertrauen.
  // START_VERTRAUEN (18.12., lib/resolve/start-vertrauen.ts, Chris: „alle starten mit 5“): mit dem Stempel startet Saison 1 wieder neutral bei 5,
  // auch bei den Toepfen ab Saison 1.
  const toepfeS1 = toepfeAbSaison1(gameState) && !startVertrauenNeutralFuer(gameState);
  const neutralPreseasonBoard = !toepfeS1 && isSeasonOnePreseasonNeutralBoard(gameState);
  const initialSeason = !toepfeS1 && (resolveSeasonNumberFromState(gameState) ?? 1) === 1;
  // Nach der Abrechnung gilt ihr Stand (W4): die Ziele der abgerechneten Saison werden nicht neu erzeugt.
  const abgerechnet = (gameState.seasonState.objectiveRewardApplyLogs ?? []).find((log) => log.seasonId === gameState.season.id)?.payload.ziele ?? [];

  for (const team of nurTeamIds ? gameState.teams.filter((t) => nurTeamIds.includes(t.teamId)) : gameState.teams) {
    const row = rowsByTeamId.get(team.teamId);
    if (!row) {
      warnings.push(`${team.teamId}:objective_row_missing`);
      continue;
    }

    const identity = gameState.teamIdentities.find((entry) => entry.teamId === team.teamId) ?? null;
    const profile = getTeamStrategyProfile(gameState, team.teamId);
    const festgeschrieben = abgerechnet.filter((ziel) => ziel.teamId === team.teamId);
    const teamObjectives = festgeschrieben.length > 0
      ? festgeschrieben
      : mergeStoredTeamObjectives({ gameState, teamId: team.teamId, generation: buildTeamObjectives({ gameState, team, row, rowsByTeamId, identity, profile }) });
    objectives.push(...teamObjectives);
    const storedBoard = gameState.seasonState.boardConfidence?.[team.teamId] ?? null;
    const previousSeasonBoard = gameState.seasonState.previousSeasonBoardConfidence?.[team.teamId] ?? null;
    const gmAssignment = gameState.seasonState.teamGeneralManagers?.[team.teamId];
    // `assignedSeasonId` wird jede Saison auch beim BEHALTENEN Sportchef neu gesetzt. Mit Stempel `vertrauenAktuell` zaehlt nur ein echter Wechsel.
    const gmChangedThisSeason = vertrauenAktuellAktivFuer(gameState)
      ? gmAssignment?.changedSeasonId === gameState.season.id
      : gmAssignment?.assignedSeasonId === gameState.season.id;
    // Slice 4 (F2): captain leadership dampens perceivedPressure under V2. selectTeamCaptain auto-derives
    // the top-leadership roster player, so this works even when no captain was manually assigned.
    const captainLeadershipScore = isBoardObjectivesV2Enabled() && !kapitaensProfilAktiv(gameState)
      ? selectTeamCaptain(gameState, team.teamId)?.leadershipScore ?? null
      : null;
    const board = calculateBoardConfidence({
      teamId: team.teamId,
      identity,
      objectives: teamObjectives,
      storedBoard,
      previousSeasonBoard,
      gmChangedThisSeason,
      neutralPreseasonBoard,
      initialSeason,
      captainLeadershipScore,
      captainDampProfil: isBoardObjectivesV2Enabled() ? kapitaensVorstandsDaempfung(gameState, team.teamId) : null,
      ereignisPunkte: ereignisVertrauenPunkte(gameState, team.teamId),
      abgerechnet: (gameState.seasonState.objectiveRewardApplyLogs ?? []).some((log) => log.seasonId === gameState.season.id),
    });
    boardConfidence[team.teamId] = board;
    // Die neuen Vorstandsziele (Office 21.11) steuern die KI-Kaeufe nicht mit: erst nach einer Messung mit 32 KI-Teams.
    aiBiasByTeamId[team.teamId] = buildAiBias({
      teamId: team.teamId,
      objectives: teamObjectives.filter((o) => !/^(board-lieblingsspieler|board-vertragslaufzeiten|vorstand-gespraech-|vorstand-transfer-bilanz)/.test(o.objectiveId)),
      board,
    });
  }

  const overview = {
    seasonId: gameState.season.id,
    objectives,
    boardConfidence,
    aiBiasByTeamId,
    warnings: Array.from(new Set(warnings)),
  };
  if (!nurTeamIds) TEAM_OBJECTIVE_OVERVIEW_CACHE.set(gameState, overview);
  return overview;
}

export function buildTeamSeasonObjectiveSettlement(gameState: GameState, nurTeamIds?: string[]): TeamSeasonObjectiveSettlement {
  const overview = buildTeamObjectiveOverview(gameState, nurTeamIds);
  const teamById = new Map(gameState.teams.map((team) => [team.teamId, team] as const));
  const rows: TeamSeasonObjectiveSettlementRow[] = overview.objectives.map((objective) => {
    // KRITISCH (Doppelauszahlung): Objectives aus dem Sponsor-Vertrags-Spiegel (`sponsor_v2_contract`)
    // tragen dieselben rewardCash/penaltyCash wie die echten Vertragskomponenten — die werden aber bereits
    // im Sponsor-Settlement (sponsor-settlement-service.ts, VOR diesem Board-Settlement) auf team.cash
    // gebucht. Hier NUR die Board-Confidence-Wirkung behalten, cashDelta = 0, sonst käme Sponsorgeld ~2×
    // an (und verfehlte Rangziele würden doppelt bestraft). Nicht-Sponsor-Board-Ziele zahlen normal.
    const isSponsorContractMirror = (objective.source ?? "").includes("sponsor_v2_contract");
    // KEINE GELDSTRAFEN (Chris 18.11.): ein erfuelltes Ziel bringt Geld, ein verfehltes kostet nur Vertrauen. `penaltyCash`
    // bleibt als totes Altfeld an den Datensaetzen und wird weder gebucht noch gezeigt (Fund 21.11.: hier wurde es abgezogen).
    const cashDelta = isSponsorContractMirror ? 0 : objective.status === "completed" ? objective.rewardCash ?? 0 : 0;
    const boardConfidenceDelta =
      objective.status === "completed" || objective.status === "failed" || objective.status === "at_risk" || wirdErstBeiAbrechnungGewertet(objective.objectiveId) || istTransferBilanzZiel(objective.objectiveId)
        ? objective.boardConfidenceDelta ?? 0
        : 0;
    const visibleResult = cashDelta > 0 || boardConfidenceDelta > 0 ? "plus" : cashDelta < 0 || boardConfidenceDelta < 0 ? "minus" : "neutral";
    return {
      teamId: objective.teamId,
      teamName: teamById.get(objective.teamId)?.name ?? objective.teamId,
      objectiveId: objective.objectiveId,
      label: objective.label,
      category: objective.category,
      status: objective.status,
      cashDelta: roundValue(cashDelta, 1),
      boardConfidenceDelta: roundValue(boardConfidenceDelta, 2),
      visibleResult,
      reason: `${objective.status}: ${String(objective.currentValue ?? "—")} / ${String(objective.targetValue ?? "—")}`,
      targetValue: objective.targetValue ?? null,
    };
  });

  const byTeamId: TeamSeasonObjectiveSettlement["byTeamId"] = {};
  for (const row of rows) {
    const summary = byTeamId[row.teamId] ?? {
      teamId: row.teamId,
      teamName: row.teamName,
      completed: 0,
      failed: 0,
      atRisk: 0,
      open: 0,
      cashDelta: 0,
      boardConfidenceDelta: 0,
      resultLabel: "neutral",
    };
    if (row.status === "completed") summary.completed += 1;
    if (row.status === "failed") summary.failed += 1;
    if (row.status === "at_risk") summary.atRisk += 1;
    if (row.status === "open" && !istTransferBilanzZiel(row.objectiveId)) summary.open += 1;
    summary.cashDelta = roundValue(summary.cashDelta + row.cashDelta, 1);
    summary.boardConfidenceDelta = roundValue(summary.boardConfidenceDelta + row.boardConfidenceDelta, 2);
    summary.resultLabel =
      summary.cashDelta > 0 || summary.boardConfidenceDelta > 0
        ? "plus"
        : summary.cashDelta < 0 || summary.boardConfidenceDelta < 0
          ? "minus"
          : "neutral";
    byTeamId[row.teamId] = summary;
  }

  return {
    seasonId: gameState.season.id,
    rows,
    byTeamId,
    totals: {
      cashDelta: roundValue(rows.reduce((sum, row) => sum + row.cashDelta, 0), 1),
      boardConfidenceDelta: roundValue(rows.reduce((sum, row) => sum + row.boardConfidenceDelta, 0), 2),
      completed: rows.filter((row) => row.status === "completed").length,
      failed: rows.filter((row) => row.status === "failed").length,
    },
  };
}

export type ObjectiveRewardApplyResult = {
  ok: boolean;
  applied: boolean;
  duplicateDetected: boolean;
  auditLogId: string | null;
  settlement: TeamSeasonObjectiveSettlement;
  gameState: GameState;
  warnings: string[];
};

export function applyTeamSeasonObjectiveRewards(
  gameState: GameState,
  input?: { saveId?: string; seasonId?: string; execute?: boolean },
): ObjectiveRewardApplyResult {
  const seasonId = input?.seasonId ?? gameState.season.id;
  const settlement = buildTeamSeasonObjectiveSettlement(gameState);
  const existingLog = (gameState.seasonState.objectiveRewardApplyLogs ?? []).find((log) => log.seasonId === seasonId) ?? null;
  const warnings: string[] = [];

  if (existingLog) {
    return {
      ok: true,
      applied: false,
      duplicateDetected: true,
      auditLogId: existingLog.id,
      settlement,
      gameState,
      warnings,
    };
  }

  if (!input?.execute) {
    return {
      ok: true,
      applied: false,
      duplicateDetected: false,
      auditLogId: null,
      settlement,
      gameState,
      warnings,
    };
  }

  const nextTeams = gameState.teams.map((team) => {
    const summary = settlement.byTeamId[team.teamId];
    if (!summary || summary.cashDelta === 0) {
      return team;
    }
    return {
      ...team,
      // KEIN Math.max(0,…): negatives Cash ist ein valider Zustand (auch das Sponsor-Settlement clampt nicht).
      // Ein Clamp würde bei bereits negativem Cash eine Board-STRAFE stillschweigend in Schuldenerlass
      // verwandeln (Cash springt auf 0). Strafe muss voll greifen.
      cash: roundValue((team.cash ?? 0) + summary.cashDelta, 1),
    };
  });

  // Festschreiben, was abgerechnet wurde, für die menschlichen Teams (nur sie sehen den Rückblick ihrer Ziele).
  const controlSettings = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const abgerechneteZiele = buildTeamObjectiveOverview(gameState).objectives.filter((ziel) => controlSettings[ziel.teamId]?.controlMode === "manual");

  const nextBoardConfidence = { ...(gameState.seasonState.boardConfidence ?? {}) };
  for (const [teamId, summary] of Object.entries(settlement.byTeamId)) {
    if (!summary || summary.boardConfidenceDelta === 0) {
      continue;
    }
    const current = nextBoardConfidence[teamId];
    const nextValue = roundValue(clamp((current?.value ?? 5) + summary.boardConfidenceDelta, 1, 10), 1);
    nextBoardConfidence[teamId] = {
      teamId,
      value: nextValue,
      pressure: roundValue(clamp(11 - nextValue, 1, 10), 1),
      warnings: current?.warnings ?? [],
    };
  }

  // Gebucht ist am Ende NUR der Wert aus `refreshTeamObjectiveState` (Basis plus jede Ziel-Wirkung genau einmal): er ersetzt die
  // Zwischensumme oben. Das Protokoll unten ist der Schalter, der die erst jetzt faelligen Wirkungen mitrechnet.
  const auditLogId = `objective-reward:${seasonId}:${Date.now()}`;
  const nextGameState: GameState = {
    ...gameState,
    teams: nextTeams,
    seasonState: {
      ...gameState.seasonState,
      boardConfidence: nextBoardConfidence,
      objectiveRewardApplyLogs: [
        ...(gameState.seasonState.objectiveRewardApplyLogs ?? []),
        {
          id: auditLogId,
          saveId: input.saveId ?? gameState.season.id,
          seasonId,
          action: "apply",
          payload: {
            totalCashDelta: settlement.totals.cashDelta,
            totalBoardConfidenceDelta: settlement.totals.boardConfidenceDelta,
            appliedTeams: Object.keys(settlement.byTeamId).length,
            // Die Aufteilung je Team gehört in den Beleg, nicht in eine spätere Nachrechnung —
            // siehe Kommentar am Typ. `settlement` ist genau die Grundlage, aus der oben `nextTeams`
            // gebaut wurde, also protokolliert der Log das GEBUCHTE und nicht etwas Ähnliches.
            cashDeltaByTeamId: Object.fromEntries(
              Object.values(settlement.byTeamId)
                .filter((summary) => summary.cashDelta !== 0)
                .map((summary) => [summary.teamId, summary.cashDelta] as const),
            ),
            ...(abgerechneteZiele.length > 0 ? { ziele: abgerechneteZiele } : {}),
          },
          createdAt: new Date().toISOString(),
        },
      ],
    },
  };

  return {
    ok: true,
    applied: true,
    duplicateDetected: false,
    auditLogId,
    settlement,
    gameState: refreshTeamObjectiveState(nextGameState),
    warnings,
  };
}

/**
 * EIN ZIEL: hat eine Unterschrift das Saisonziel verschoben, wird der gespeicherte Stand dieses Teams sofort nachgezogen. Sonst lasen
 * Office und Gespraeche bis zum naechsten Auffrischen noch das alte Ziel.
 */
export function frischeVerschobenesZielAuf(vorher: GameState, nachher: GameState, teamId: string): GameState {
  if (vereinbarteZielVerschiebung(vorher, teamId) === vereinbarteZielVerschiebung(nachher, teamId) && ersetzendeKarte(vorher, teamId) === ersetzendeKarte(nachher, teamId)) return nachher;
  const alle = nachher.seasonState.teamSeasonObjectives ?? [];
  const eigene = (o: TeamSeasonObjectiveRecord) => o.seasonId === nachher.season.id && o.teamId === teamId;
  if (!alle.some(eigene)) return nachher;
  return { ...nachher, seasonState: { ...nachher.seasonState, teamSeasonObjectives: [...alle.filter((o) => !eigene(o)), ...getTeamObjectives(nachher, teamId)] } };
}

export function getTeamObjectives(gameState: GameState, teamId: string) {
  return buildTeamObjectiveOverview(gameState).objectives.filter((objective) => objective.teamId === teamId);
}

export type TeamBoardFlowSignals = {
  blockers: string[];
  warnings: string[];
};

export function getTeamBoardFlowSignals(gameState: GameState, teamId: string | null): TeamBoardFlowSignals {
  if (!teamId) {
    return { blockers: [], warnings: [] };
  }

  const board = buildTeamObjectiveOverview(gameState).boardConfidence[teamId];
  if (!board) {
    return { blockers: [], warnings: [] };
  }

  // Anzeige: das Platzhalter-Ziel "Endrang Top 1" der Sterne-Vertraege allein loest keine "Ziel nicht auf Kurs"-Warnung aus.
  // Vertrauen und Druck (`board`) rechnen unveraendert.
  const echte = buildTeamObjectiveOverview(gameState).objectives.filter(
    (objective) => objective.teamId === teamId && !objective.optional && !istSponsorPlatzhalterZiel(gameState, objective),
  );
  const blockers = board.warnings.filter(
    (warning) => warning === "board_objectives_failed" && echte.some((o) => o.status === "failed"),
  );
  // „Gefährdet“ erst, wenn ein Spieltag gewertet ist (s. `vorDemErstenSpieltag`).
  const vorStart = vorDemErstenSpieltag(gameState);
  const warnings = board.warnings.filter(
    (warning) => (warning === "board_objectives_at_risk" && !vorStart && echte.some((o) => o.status === "at_risk")) || warning === "high_board_pressure",
  );
  return { blockers, warnings };
}

function buildStoredObjectiveAiBiasByTeamId(gameState: GameState) {
  const cached = TEAM_OBJECTIVE_AI_BIAS_CACHE.get(gameState);
  if (cached) {
    return cached;
  }

  const currentSeasonId = gameState.season.id;
  const storedObjectives = (gameState.seasonState.teamSeasonObjectives ?? []).filter(
    (objective) => objective.seasonId === currentSeasonId,
  );
  const storedBoardConfidence = gameState.seasonState.boardConfidence ?? {};
  const hasStoredBoardConfidence = Object.keys(storedBoardConfidence).length > 0;
  if (storedObjectives.length === 0 && !hasStoredBoardConfidence) {
    return null;
  }

  const objectivesByTeamId = new Map<string, TeamSeasonObjectiveRecord[]>();
  for (const objective of storedObjectives) {
    const objectives = objectivesByTeamId.get(objective.teamId) ?? [];
    objectives.push(objective);
    objectivesByTeamId.set(objective.teamId, objectives);
  }

  const initialSeason = (!toepfeAbSaison1(gameState) || startVertrauenNeutralFuer(gameState)) && (resolveSeasonNumberFromState(gameState) ?? 1) === 1;
  const aiBiasByTeamId: Record<string, TeamObjectiveAiBias> = {};
  for (const team of gameState.teams) {
    const objectives = objectivesByTeamId.get(team.teamId) ?? [];
    const identity = gameState.teamIdentities.find((entry) => entry.teamId === team.teamId) ?? null;
    const storedBoard = storedBoardConfidence[team.teamId] ?? null;
    const board = storedBoard ?? calculateBoardConfidence({ teamId: team.teamId, identity, objectives, storedBoard: null, initialSeason });
    aiBiasByTeamId[team.teamId] = buildAiBias({ teamId: team.teamId, objectives, board });
  }

  TEAM_OBJECTIVE_AI_BIAS_CACHE.set(gameState, aiBiasByTeamId);
  return aiBiasByTeamId;
}

export function getTeamObjectiveAiBias(gameState: GameState, teamId: string) {
  const storedBias = buildStoredObjectiveAiBiasByTeamId(gameState);
  if (storedBias) {
    return storedBias[teamId] ?? null;
  }
  return buildTeamObjectiveOverview(gameState).aiBiasByTeamId[teamId] ?? null;
}

export function refreshTeamObjectiveState(gameState: GameState): GameState {
  const overview = buildTeamObjectiveOverview(gameState);
  const currentSeasonId = gameState.season.id;
  const otherSeasonObjectives = (gameState.seasonState.teamSeasonObjectives ?? []).filter(
    (objective) => objective.seasonId !== currentSeasonId,
  );

  // Stempel `vertrauenAktuell`: den Stand der Rechnung mitschreiben (`lib/board/vertrauen-abgleich.ts`).
  const boardConfidence = vertrauenAktuellAktivFuer(gameState)
    ? Object.fromEntries(Object.entries(overview.boardConfidence).map(([teamId, board]) => [teamId, { ...board, berechnet: board.value }]))
    : overview.boardConfidence;

  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      teamSeasonObjectives: [...otherSeasonObjectives, ...overview.objectives],
      boardConfidence: {
        ...(gameState.seasonState.boardConfidence ?? {}),
        ...boardConfidence,
      },
    },
  };
}

/* ===================================================================== Office 21.11: Zieltausch im Vorstandsgespraech */

/** Der volle Kandidaten-Pool eines Teams (nicht nur der vergebene Slate). Reine Rechnung auf dem GameState. */
export function getTeamObjectivePool(gameState: GameState, teamId: string): TeamSeasonObjectiveRecord[] {
  const rows = buildTeamSeasonOverviewRows({ gameState });
  const rowsByTeamId = new Map(rows.map((row) => [row.teamId, row] as const));
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  const row = rowsByTeamId.get(teamId);
  if (!team || !row) return [];
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId) ?? null;
  const profile = getTeamStrategyProfile(gameState, teamId);
  const pool = buildTeamObjectives({ gameState, team, row, rowsByTeamId, identity, profile, vollerPool: true }).pool;
  // Unter dem Ziel-Pool gibt es als Ersatz nur Pool-Ziele.
  return vorstandZielPoolFuer(gameState) === "neu" ? pool.filter((o) => zielPoolKeyVon(o) != null) : pool;
}

/** Ziele, die der Mensch im Gespraech tauschen darf: vom Vorstand frei vergebene, noch nicht entschiedene Saisonziele. */
export function istZielTauschbar(objective: TeamSeasonObjectiveRecord): boolean {
  if (objective.status === "completed" || objective.status === "failed") return false;
  if (/^(board-|vorstand-|sponsor-)/.test(objective.objectiveId)) return false;
  const source = objective.source ?? "";
  if (/sponsor_v2|vorstand_|status_stale|human_board_confidence_penalty/.test(source)) return false;
  return true;
}

/** VORSTAND_ZIEL_POOL: ein Ersatz haelt Gruppenlimit und „Nie zusammen“ ein. Ohne Regel immer ja. */
export function zielTauschImPool(gameState: GameState, uebrige: readonly TeamSeasonObjectiveRecord[], kandidat: TeamSeasonObjectiveRecord): boolean {
  if (vorstandZielPoolFuer(gameState) !== "neu") return true;
  const key = zielPoolKeyVon(kandidat);
  if (!key) return false;
  return zielPoolPasst(uebrige.map(zielPoolKeyVon).filter((k): k is ZielPoolKey => k != null), key);
}

/** Der Tausch ist bis einschliesslich Spieltag 10 (Saisonmitte) oder im Transferfenster erlaubt, danach nicht mehr. */
export const ZIELTAUSCH_LETZTER_SPIELTAG = 10;

export function zielTauschZeitfenster(gameState: GameState): { erlaubt: boolean; grund: string | null } {
  const gespielt = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((e) => e.seasonId === gameState.season.id)
      .map((e) => e.matchdayId)
      .filter(Boolean),
  ).size;
  if (gespielt <= ZIELTAUSCH_LETZTER_SPIELTAG) return { erlaubt: true, grund: null };
  if (evaluateGamePhaseAction(gameState, "credit_borrow").allowed) return { erlaubt: true, grund: null };
  return {
    erlaubt: false,
    grund: `Ziele lassen sich nur bis Spieltag ${ZIELTAUSCH_LETZTER_SPIELTAG} (Saisonmitte) oder im Transferfenster tauschen: danach wäre ein schon halb gewonnenes Ziel ein billiger Ausweg.`,
  };
}

/**
 * Das Ersatzziel fuer einen Tausch: dieselbe Regel fuer die Vorpruefung im Gespraech (`bitteSperre`) und die Wirkung
 * (`tauscheVorstandsZiel`), damit gezeigt = gebucht gilt. Rein lesend.
 */
export function findeZielErsatz(
  gameState: GameState,
  teamId: string,
  alt: TeamSeasonObjectiveRecord,
): { neu: TeamSeasonObjectiveRecord | null; grund: string | null } {
  const stored = (gameState.seasonState.teamSeasonObjectives ?? []).filter(
    (o) => o.seasonId === gameState.season.id && o.teamId === teamId,
  );
  const bereich = bereichDesZiels(alt);
  const uebrige = stored.filter((o) => o.objectiveId !== alt.objectiveId);
  const pool = getTeamObjectivePool(gameState, teamId);
  const kontext = { kaderUnterSoll: kaderUnterSoll(gameState, teamId) };
  const vorhanden = new Set(stored.map((o) => o.objectiveId));
  const taugt = (kandidat: TeamSeasonObjectiveRecord) =>
    !vorhanden.has(kandidat.objectiveId) &&
    istZielTauschbar(kandidat) &&
    // Ein schon erfuelltes (oder verfehltes) Kandidatenziel waere ein geschenkter Erfolg bzw. ein Schlupfloch.
    kandidat.status !== "failed" &&
    kandidat.status !== "completed" &&
    !ersterWiderspruch(uebrige, kandidat, kontext) &&
    zielTauschImPool(gameState, uebrige, kandidat);
  const gleicheKategorie = pool.filter((k) => k.category === alt.category && taugt(k));
  const gleicherBereich = pool.filter((k) => bereichDesZiels(k) === bereich && taugt(k));
  const neu = gleicheKategorie[0] ?? gleicherBereich[0] ?? null;
  return {
    neu,
    grund: neu ? null : "Der Vorstand hat für diesen Bereich kein anderes Ziel, das zu den übrigen passt.",
  };
}

export type ZielTauschErgebnis = {
  ok: boolean;
  reason: string | null;
  meldung: string;
  gameState: GameState;
  alt?: { objectiveId: string; label: string };
  neu?: { objectiveId: string; label: string };
};

/**
 * Tauscht ein Saisonziel gegen das naechste Ziel desselben Bereichs, das keinem der uebrigen Ziele widerspricht.
 * Der Aufrufer (Vorstandsgespraech) verbraucht das Gespraech; hier steht nur die Wirkung.
 */
export function tauscheVorstandsZiel(gameState: GameState, teamId: string, objectiveId: string): ZielTauschErgebnis {
  const stored = (gameState.seasonState.teamSeasonObjectives ?? []).filter(
    (o) => o.seasonId === gameState.season.id && o.teamId === teamId,
  );
  const alt = stored.find((o) => o.objectiveId === objectiveId);
  const fehler = (reason: string, meldung: string): ZielTauschErgebnis => ({ ok: false, reason, meldung, gameState });
  if (!alt) return fehler("ziel_unbekannt", "Dieses Ziel gibt es nicht.");
  if (!istZielTauschbar(alt)) return fehler("ziel_nicht_tauschbar", "Dieses Ziel kann nicht getauscht werden.");
  const zeit = zielTauschZeitfenster(gameState);
  if (!zeit.erlaubt) return fehler("tausch_zu_spaet", zeit.grund ?? "Der Tausch ist jetzt nicht mehr möglich.");
  const gefunden = findeZielErsatz(gameState, teamId, alt);
  if (!gefunden.neu) return fehler("kein_ersatz", gefunden.grund ?? "Der Vorstand hat für diesen Bereich kein anderes Ziel, das zu den übrigen passt.");
  const neu = gefunden.neu;
  const ersatz: TeamSeasonObjectiveRecord = {
    ...neu,
    source: `${neu.source}+gespraech_tausch`,
    ersetzt: { label: alt.label, weil: "Im Gespräch mit dem Vorstand getauscht." },
  };
  const teamZiele = stored.map((o) => (o.objectiveId === objectiveId ? ersatz : o));
  const andere = (gameState.seasonState.teamSeasonObjectives ?? []).filter(
    (o) => !(o.seasonId === gameState.season.id && o.teamId === teamId),
  );
  const next: GameState = {
    ...gameState,
    seasonState: { ...gameState.seasonState, teamSeasonObjectives: [...andere, ...teamZiele] },
  };
  return {
    ok: true,
    reason: null,
    meldung: `Ziel getauscht: „${alt.label}“ gegen „${ersatz.label}“.`,
    gameState: next,
    alt: { objectiveId: alt.objectiveId, label: alt.label },
    neu: { objectiveId: ersatz.objectiveId, label: ersatz.label },
  };
}
