import type {
  DisciplineResultRecord,
  GameState,
  Player,
  PlayerProgressionSpendEventRecord,
  RosterPromisedRole,
  Team,
  TransferHistoryEntry,
} from "@/lib/data/olyDataTypes";
import {
  buildTeamSeasonObjectiveSettlement,
  type TeamSeasonObjectiveSettlement,
} from "@/lib/board/team-season-objectives-service";
import { buildPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { ruhmRangwert, saisonMedaillenPunkte } from "@/lib/foundation/medaillen-punkte-saison";
import { mvsErsatzFuer } from "@/lib/resolve/mvs-ersatz";
import { buildPlayerSeasonPerformanceMap } from "@/lib/foundation/player-season-performance";
import {
  buildMostImprovedRows,
  formatMostImprovedValue,
  resolveMostImprovedWinner,
} from "@/lib/foundation/most-improved-service";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { isLeagueSplitActive } from "@/lib/season/league-split";
import { resolveProjectedRankWithTiePolicy } from "@/lib/standings/standings-tiebreaker-policy";
import { transfersBisSaisonAbschluss } from "@/lib/season/saison-abschluss-zeit";

/** Die Auszeichnungen für die Anzeige: ohne die nach MVS vergebene Krone alter Spiele. */
export const sichtbareAwards = <T extends { source?: string | null }>(awards: readonly T[]): T[] =>
  awards.filter((award) => award.source !== "player-rating-contract.mvs");

export type SeasonReviewAward = {
  awardId: string;
  label: string;
  category: "team" | "player" | "transfer" | "discipline";
  winnerType: "team" | "player";
  winnerId: string;
  winnerName: string;
  value: number | string | null;
  reason: string;
  source: string;
};

export type SeasonReviewNamedValue = {
  id: string;
  name: string;
  playerId?: string | null;
  teamId?: string | null;
  teamName?: string | null;
  value: number | string | null;
  label: string;
  source: string;
  /** Nur Endtabelle: Platz (bei aktivem Liga-Split liga-lokal) und Liga des Teams. */
  rank?: number | null;
  leagueTier?: string | null;
};

export type SeasonReviewTransferHighlight = {
  transferId: string;
  label: string;
  playerId: string;
  playerName: string;
  teamId: string | null;
  teamName: string | null;
  value: number | null;
  source: string;
};

export type SeasonReviewPromisedRoleSignal = {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  promisedRole: RosterPromisedRole;
  appearances: number;
  expectedAppearances: number;
  source: string;
};

export type SeasonReviewXpDevelopmentRow = {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  seasonId: string;
  xpEarned: number;
  xpSpent: number;
  attributeDelta: number;
  marketValueDelta: number | null;
  salaryPreviewDelta: number | null;
  fairSnapshot: boolean;
  label: string;
  source: string;
};

export type SeasonReviewXpDevelopmentReport = {
  topImproved: SeasonReviewXpDevelopmentRow[];
  bottom20: SeasonReviewXpDevelopmentRow[];
  bottomLabel: "least_improved" | "declined";
  missingFairSnapshot: SeasonReviewXpDevelopmentRow[];
};

export type SeasonReview = {
  championTeam: SeasonReviewNamedValue | null;
  finalTable: SeasonReviewNamedValue[];
  topPlayers: SeasonReviewNamedValue[];
  topDisciplinePerformances: SeasonReviewNamedValue[];
  awards: SeasonReviewAward[];
  storylines: Array<{ storylineId: string; text: string; source: string }>;
  transferHighlights: SeasonReviewTransferHighlight[];
  teamHighlights: SeasonReviewNamedValue[];
  objectiveSettlement: TeamSeasonObjectiveSettlement;
  promisedRoleSignals: SeasonReviewPromisedRoleSignal[];
  xpDevelopmentRankings: SeasonReviewXpDevelopmentReport;
  warnings: string[];
};

function roundValue(value: number, digits = 1) {
  return Number(value.toFixed(digits));
}

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function teamLabel(team: Team | null | undefined) {
  return team?.name ?? team?.shortCode ?? "—";
}

function playerLabel(player: Player | null | undefined) {
  return player?.name ?? "—";
}

function getPromisedRoleExpectedAppearances(role: RosterPromisedRole) {
  if (role === "starter") return 7;
  if (role === "rotation") return 4;
  if (role === "bench") return 2;
  return 1;
}

function getSeasonMatchdayResultIds(gameState: GameState) {
  return new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((entry) => entry.seasonId === gameState.season.id && entry.status !== "voided")
      .map((entry) => entry.id),
  );
}

const LIGA_REIHENFOLGE: Record<string, number> = { liga1: 0, liga2: 1 };
const LIGA_LABEL: Record<string, string> = { liga1: "Liga 1", liga2: "Liga 2" };

/**
 * ENDTABELLE DES SAISONRUECKBLICKS — LIGA-LOKAL, SOBALD DER LIGA-SPLIT AKTIV IST (02.11.).
 *
 * Bis hier las die Funktion `standing.rank` blind durch und sortierte danach. Im Battle Mode mit
 * zwei Ligen gibt das eine von zwei falschen Tabellen, je nachdem, wie der gespeicherte Rang
 * entstanden ist:
 *   - globale Raenge 1..32 (jede Abrechnung vor `ef4e81c56`, Formkarten-Strafe rankte global): die
 *     Liga-1-Tabelle zeigt 1, 5, 6, 7, 9, 11, 13 … — GEMESSEN am Battle-Save „Battle Mode VW – alle
 *     Figuren (02.11.)": Liga 1 trug die Raenge 1,5,6,7,9,10,11,13,16,19,20,23,25,26,31,32.
 *   - liga-lokale Raenge 1..16: zwei Teams auf Rang 1, die Sortierung mischt beide Ligen
 *     reissverschlussartig, und `finalTable[0]` (= Champion-Award) ist zufaellig der Liga-1- ODER der
 *     Liga-2-Erste, je nach Einfuegereihenfolge der Standings.
 *
 * Deshalb vergibt der Rueckblick die Raenge bei aktivem Split selbst, je Liga aus den Punkten
 * (dieselbe Sortierung wie Buchung und Nachbuchung: Punkte -> Punkteverhaeltnis -> …), und stellt
 * Liga 1 vor Liga 2 — der Champion ist damit immer der Liga-1-Erste. Dasselbe Muster wie
 * `applyFormCardPenaltyWithRerank` (form-card-penalty-service.ts, Commit ef4e81c56).
 *
 * OHNE SPLIT (Manager Mode, jeder Save ohne `leagueByTeamId`) bleibt der Pfad bit-identisch: der
 * gespeicherte Rang wird unveraendert gelesen.
 */
function buildFinalTable(gameState: GameState) {
  const teamsById = new Map(gameState.teams.map((team) => [team.teamId, team]));
  const standings = gameState.seasonState.standings ?? {};

  if (!isLeagueSplitActive(gameState)) {
    return Object.entries(standings)
      .map(([teamId, standing]) => {
        const team = teamsById.get(teamId) ?? null;
        return {
          id: teamId,
          name: teamLabel(team),
          teamId,
          teamName: teamLabel(team),
          value: standing.points,
          rank: standing.rank ?? null,
          label: standing.rank != null ? `#${standing.rank} · ${zahlDe(standing.points)} Punkte` : `${zahlDe(standing.points)} Punkte`,
          source: "seasonState.standings",
        };
      })
      .sort((left, right) => {
        if (left.rank != null && right.rank != null && left.rank !== right.rank) return left.rank - right.rank;
        if (left.rank != null) return -1;
        if (right.rank != null) return 1;
        return (Number(right.value) || 0) - (Number(left.value) || 0);
      });
  }

  const gruppen = new Map<string, string[]>();
  for (const teamId of Object.keys(standings)) {
    // Die Liga, in der gespielt wurde: nach dem Auf-/Abstieg beschreibt `leagueByTeamId` schon die naechste Saison.
    const liga = ligaDerSaisonVon(gameState, teamId) ?? "ohne_liga";
    gruppen.set(liga, [...(gruppen.get(liga) ?? []), teamId]);
  }
  const ligen = [...gruppen.keys()].sort(
    (left, right) => (LIGA_REIHENFOLGE[left] ?? 9) - (LIGA_REIHENFOLGE[right] ?? 9),
  );

  return ligen.flatMap((liga) => {
    const teamIds = gruppen.get(liga) ?? [];
    // `deterministic_sort`: der Rueckblick braucht fuer jedes Team einen Platz, auch bei exaktem
    // Gleichstand (die Buchung laesst den dann bewusst offen, `block_on_tie`). Die Reihenfolge ist
    // dieselbe `sortForProjectedPoints`-Sortierung, nur ohne die offene Luecke.
    const rangJeTeam = resolveProjectedRankWithTiePolicy(
      teamIds.map((teamId) => {
        const standing = standings[teamId]!;
        return {
          teamId,
          teamName: teamLabel(teamsById.get(teamId)),
          totalScore: null,
          projectedPoints: standing.points ?? 0,
          currentRank: standing.rank ?? null,
          currentPoints: standing.points ?? 0,
          matchdayRank: null,
          cash: teamsById.get(teamId)?.cash ?? null,
          verhaeltnis: typeof standing.verhaeltnis === "number" ? standing.verhaeltnis : null,
        };
      }),
      "deterministic_sort",
    );
    const ligaLabel = LIGA_LABEL[liga] ?? null;
    return teamIds
      .map((teamId) => {
        const standing = standings[teamId]!;
        const team = teamsById.get(teamId) ?? null;
        const rank = rangJeTeam.get(teamId) ?? null;
        const praefix = [rank != null ? `#${rank}` : null, ligaLabel].filter(Boolean).join(" ");
        return {
          id: teamId,
          name: teamLabel(team),
          teamId,
          teamName: teamLabel(team),
          value: standing.points,
          rank,
          leagueTier: liga === "ohne_liga" ? null : liga,
          label: praefix ? `${praefix} · ${zahlDe(standing.points)} Punkte` : `${zahlDe(standing.points)} Punkte`,
          source: "seasonState.standings",
        };
      })
      .sort((left, right) => (left.rank ?? Number.POSITIVE_INFINITY) - (right.rank ?? Number.POSITIVE_INFINITY));
  });
}

function buildTeamAxisHighlights(gameState: GameState) {
  const rosterByTeam = new Map<string, Player[]>();
  const playersById = new Map(gameState.players.map((player) => [player.id, player]));
  for (const roster of gameState.rosters) {
    const player = playersById.get(roster.playerId);
    if (!player) continue;
    const list = rosterByTeam.get(roster.teamId) ?? [];
    list.push(player);
    rosterByTeam.set(roster.teamId, list);
  }
  const axisLabels = [
    ["pow", "stärkstes Power-Team", "POW"] as const,
    ["spe", "stärkstes Speed-Team", "SPE"] as const,
    ["men", "stärkstes Mental-Team", "MEN"] as const,
    ["soc", "stärkstes Social-Team", "SOC"] as const,
  ];
  return axisLabels.flatMap(([axis, label, shortLabel]) => {
    const rows: SeasonReviewNamedValue[] = gameState.teams
      .map((team) => {
        const players = rosterByTeam.get(team.teamId) ?? [];
        if (players.length === 0) return null;
        const average = players.reduce((sum, player) => sum + (player.coreStats[axis] ?? 0), 0) / players.length;
        return {
          id: `team-axis-${axis}-${team.teamId}`,
          name: team.name,
          teamId: team.teamId,
          teamName: team.name,
          value: roundValue(average, 1),
          label: `${label}: ${roundValue(average, 1)} ${shortLabel}`,
          source: "rosters.players.coreStats",
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry != null)
      .sort((left, right) => (Number(right.value) || 0) - (Number(left.value) || 0));
    return rows[0] ? [rows[0]] : [];
  });
}

/** Kaeufe nach Marktwert je C Abloese, der beste zuerst (Auszeichnung „Bester Transfer“). */
function sortiereValueKaeufe(kaeufe: readonly TransferHistoryEntry[]) {
  return kaeufe
    .filter((entry) => isFiniteNumber(entry.marketValue) && entry.fee > 0)
    .sort((left, right) => right.marketValue / Math.max(1, right.fee) - left.marketValue / Math.max(1, left.fee));
}

/** Wer hat Medaillenpunkte, der Beste zuerst (bei Gleichstand die Saison-PP). */
function saisonMedaillenRangfolge(gameState: GameState, ratings: ReturnType<typeof buildPlayerRatingContractMap>) {
  return [...saisonMedaillenPunkte(gameState)]
    .map(([playerId, punkte]) => ({ playerId, punkte, wert: ruhmRangwert(punkte, ratings.get(playerId)?.ppsSeason) }))
    .filter((entry) => entry.punkte > 0)
    .sort((left, right) => right.wert - left.wert);
}

/**
 * ZWISCHENSTAND DER RUECKBLICK-AUSZEICHNUNGEN (22.12., Reiter „Awards“ im Spielerprofil): dieselben Quellen und Sortierungen wie
 * `buildSeasonReview`, aber als volle Rangfolge der Spieler-IDs, der Erste zuerst. Dazu der Platz jedes Teams in seiner Liga
 * (Meisterschale). Reine Anzeige.
 */
export function rueckblickRangfolgen(gameState: GameState) {
  const spielerJeAward = (ids: readonly string[]) => [...new Set(ids)];
  const performances = [...buildPlayerSeasonPerformanceMap(gameState).entries()]
    .filter(([, p]) => isFiniteNumber(p.totalPoints) && p.totalPoints > 0)
    .sort((left, right) => right[1].totalPoints! - left[1].totalPoints!)
    .map(([id]) => id);
  const medaillen = saisonMedaillenRangfolge(gameState, buildPlayerRatingContractMap(gameState)).map((entry) => entry.playerId);
  const resultIds = getSeasonMatchdayResultIds(gameState);
  const auftritte = (gameState.seasonState.playerDisciplinePerformances ?? [])
    .filter((entry) => resultIds.has(entry.matchdayResultId))
    .sort((left, right) => roundValue(right.finalPlayerScore, 1) - roundValue(left.finalPlayerScore, 1))
    .map((entry) => entry.playerId);
  const kaeufe = sortiereValueKaeufe(transfersBisSaisonAbschluss(gameState).filter((entry) => entry.transferType === "buy")).map(
    (entry) => entry.playerId,
  );
  return {
    player_of_the_season: performances,
    mvs_king: medaillen,
    discipline_monster: spielerJeAward(auftritte),
    best_transfer: spielerJeAward(kaeufe),
    tabelle: new Map(buildFinalTable(gameState).map((zeile) => [zeile.id, zeile.rank ?? null] as const)),
  };
}

function buildTransferHighlights(gameState: GameState) {
  const teamsById = new Map(gameState.teams.map((team) => [team.teamId, team]));
  const playersById = new Map(gameState.players.map((player) => [player.id, player]));
  const transfers = transfersBisSaisonAbschluss(gameState);
  const buys = transfers.filter((entry) => entry.transferType === "buy");
  const sells = transfers.filter((entry) => entry.transferType === "sell");
  const transferToHighlight = (entry: TransferHistoryEntry, label: string): SeasonReviewTransferHighlight => {
    const teamId = entry.transferType === "buy" ? entry.toTeamId : entry.fromTeamId;
    const team = teamId ? teamsById.get(teamId) : null;
    return {
      transferId: entry.id,
      label,
      playerId: entry.playerId,
      playerName: playerLabel(playersById.get(entry.playerId)),
      teamId,
      teamName: teamLabel(team),
      value: entry.fee,
      source: "transferHistory",
    };
  };
  const mostExpensiveBuy = [...buys].sort((left, right) => right.fee - left.fee)[0] ?? null;
  const bestValueBuy = sortiereValueKaeufe(buys)[0] ?? null;
  const biggestGain = [...sells].sort((left, right) => (right.fee - right.marketValue) - (left.fee - left.marketValue))[0] ?? null;
  const biggestLoss = [...sells].sort((left, right) => (left.fee - left.marketValue) - (right.fee - right.marketValue))[0] ?? null;

  return [
    mostExpensiveBuy ? transferToHighlight(mostExpensiveBuy, "teuerster Kauf") : null,
    bestValueBuy ? transferToHighlight(bestValueBuy, "bester Value-Kauf") : null,
    biggestGain ? transferToHighlight(biggestGain, "größter Verkaufsgewinn") : null,
    biggestLoss ? transferToHighlight(biggestLoss, "größter Verkaufsverlust") : null,
  ].filter((entry): entry is SeasonReviewTransferHighlight => Boolean(entry));
}

function buildDisciplineHighlights(gameState: GameState, resultIds: Set<string>) {
  const playersById = new Map(gameState.players.map((player) => [player.id, player]));
  const teamsById = new Map(gameState.teams.map((team) => [team.teamId, team]));
  const disciplineById = new Map(gameState.disciplines.map((discipline) => [discipline.id, discipline]));
  return (gameState.seasonState.playerDisciplinePerformances ?? [])
    .filter((entry) => resultIds.has(entry.matchdayResultId))
    .map((entry) => {
      const player = playersById.get(entry.playerId);
      const team = teamsById.get(entry.teamId);
      const disciplineName = disciplineById.get(entry.disciplineId)?.name ?? entry.disciplineId;
      return {
        id: entry.id,
        name: playerLabel(player),
        playerId: entry.playerId,
        teamId: entry.teamId,
        teamName: teamLabel(team),
        value: roundValue(entry.finalPlayerScore, 1),
        label: `${disciplineName}: ${zahlDe(roundValue(entry.finalPlayerScore, 1))}`,
        source: "seasonState.playerDisciplinePerformances",
      };
    })
    .sort((left, right) => (Number(right.value) || 0) - (Number(left.value) || 0))
    .slice(0, 8);
}

function buildPromisedRoleSignals(gameState: GameState) {
  const playersById = new Map(gameState.players.map((player) => [player.id, player]));
  const teamsById = new Map(gameState.teams.map((team) => [team.teamId, team]));
  const performances = buildPlayerSeasonPerformanceMap(gameState);
  return gameState.rosters
    .map((roster): SeasonReviewPromisedRoleSignal | null => {
      const promisedRole = roster.promisedRole ?? null;
      if (!promisedRole) return null;
      const expectedAppearances = getPromisedRoleExpectedAppearances(promisedRole);
      const appearances = performances.get(roster.playerId)?.appearances ?? 0;
      if (appearances >= expectedAppearances) return null;
      const player = playersById.get(roster.playerId);
      const team = teamsById.get(roster.teamId);
      return {
        playerId: roster.playerId,
        playerName: playerLabel(player),
        teamId: roster.teamId,
        teamName: teamLabel(team),
        promisedRole,
        appearances,
        expectedAppearances,
        source: "rosters.promisedRole + player-season-performance",
      };
    })
    .filter((entry): entry is SeasonReviewPromisedRoleSignal => Boolean(entry))
    .sort((left, right) => (right.expectedAppearances - right.appearances) - (left.expectedAppearances - left.appearances))
    .slice(0, 12);
}

function buildXpDevelopmentRow(
  gameState: GameState,
  event: PlayerProgressionSpendEventRecord,
): SeasonReviewXpDevelopmentRow {
  const player = gameState.players.find((entry) => entry.id === event.playerId) ?? null;
  const team = gameState.teams.find((entry) => entry.teamId === event.teamId) ?? null;
  const attributeDelta = event.upgrades.reduce((sum, upgrade) => sum + (upgrade.toValue - upgrade.fromValue), 0);
  const beforeMarket = event.progressionSnapshotBefore?.marketValue;
  const afterMarket = event.progressionSnapshotAfter?.marketValuePreview ?? event.progressionSnapshotAfter?.marketValue;
  const beforeSalary = event.progressionSnapshotBefore?.salary;
  const afterSalary = event.progressionSnapshotAfter?.salaryPreview ?? event.progressionSnapshotAfter?.salary;
  const fairSnapshot = event.progressionSnapshotBefore != null && event.progressionSnapshotAfter != null;
  return {
    playerId: event.playerId,
    playerName: playerLabel(player),
    teamId: event.teamId,
    teamName: teamLabel(team),
    seasonId: event.seasonId,
    xpEarned: Math.round(event.xpEarned ?? 0),
    xpSpent: Math.round(event.xpSpent ?? 0),
    attributeDelta,
    marketValueDelta:
      typeof beforeMarket === "number" && typeof afterMarket === "number" ? roundValue(afterMarket - beforeMarket, 2) : null,
    salaryPreviewDelta:
      typeof beforeSalary === "number" && typeof afterSalary === "number" ? roundValue(afterSalary - beforeSalary, 2) : null,
    fairSnapshot,
    label: `${attributeDelta} Attribute · ${Math.round(event.xpEarned ?? 0)} XP earned · ${Math.round(event.xpSpent ?? 0)} XP spent`,
    source: fairSnapshot ? "playerProgressionEvents.beforeAfterSnapshots" : "playerProgressionEvents.missingBeforeAfterSnapshot",
  };
}

function buildXpDevelopmentRankings(gameState: GameState): SeasonReviewXpDevelopmentReport {
  const seasonEvents = (gameState.playerProgressionEvents ?? [])
    .filter((event) => event.seasonId === gameState.season.id)
    .map((event) => buildXpDevelopmentRow(gameState, event));
  const fairRows = seasonEvents.filter((entry) => entry.fairSnapshot);
  const topImproved = [...fairRows]
    .sort((left, right) => (right.attributeDelta - left.attributeDelta) || (right.xpSpent - left.xpSpent) || (right.xpEarned - left.xpEarned))
    .slice(0, 20);
  const hasRegression = fairRows.some((entry) => entry.attributeDelta < 0);
  const bottom20 = [...fairRows]
    .sort((left, right) => (left.attributeDelta - right.attributeDelta) || (left.xpSpent - right.xpSpent) || (left.xpEarned - right.xpEarned))
    .slice(0, 20);
  return {
    topImproved,
    bottom20,
    bottomLabel: hasRegression ? "declined" : "least_improved",
    missingFairSnapshot: seasonEvents.filter((entry) => !entry.fairSnapshot).slice(0, 20),
  };
}

function findDominantDisciplineWin(gameState: GameState, resultIds: Set<string>) {
  const disciplineById = new Map(gameState.disciplines.map((discipline) => [discipline.id, discipline]));
  const teamsById = new Map(gameState.teams.map((team) => [team.teamId, team]));
  const groups = new Map<string, DisciplineResultRecord[]>();
  for (const result of gameState.seasonState.disciplineResults ?? []) {
    if (!resultIds.has(result.matchdayResultId)) continue;
    const key = `${result.matchdayResultId}:${result.disciplineId}:${result.disciplineSide}`;
    groups.set(key, [...(groups.get(key) ?? []), result]);
  }
  const rows: SeasonReviewNamedValue[] = [...groups.values()]
    .map((rows) => {
      const sorted = [...rows].sort((left, right) => right.totalScore - left.totalScore);
      const winner = sorted[0] ?? null;
      const runnerUp = sorted[1] ?? null;
      if (!winner || !runnerUp) return null;
      const disciplineName = disciplineById.get(winner.disciplineId)?.name ?? winner.disciplineId;
      const team = teamsById.get(winner.teamId);
      return {
        id: winner.id,
        name: teamLabel(team),
        teamId: winner.teamId,
        teamName: teamLabel(team),
        value: roundValue(winner.totalScore - runnerUp.totalScore, 1),
        label: `${disciplineName}: +${zahlDe(roundValue(winner.totalScore - runnerUp.totalScore, 1))} Vorsprung`,
        source: "seasonState.disciplineResults",
      } satisfies SeasonReviewNamedValue;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry != null)
    .sort((left, right) => (Number(right.value) || 0) - (Number(left.value) || 0));
  return rows[0] ?? null;
}

/** Zahl mit Komma und höchstens einer Nachkommastelle (Rückblick in deutscher Schreibweise); fehlende Werte als „—“. */
const HOECHSTENS_EINE_STELLE = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });

function zahlDe(wert: number | string | null | undefined): string {
  if (wert == null) return "—";
  if (typeof wert === "string") return wert;
  return HOECHSTENS_EINE_STELLE.format(wert);
}

function makeAward(input: Omit<SeasonReviewAward, "awardId"> & { awardId: string }): SeasonReviewAward {
  return input;
}

export function buildSeasonReview(gameState: GameState): SeasonReview {
  const warnings: string[] = [];
  const finalTable = buildFinalTable(gameState);
  const championTeam = finalTable[0] ?? null;
  if (!championTeam) warnings.push("standings_source_missing");

  const resultIds = getSeasonMatchdayResultIds(gameState);
  if (resultIds.size === 0) warnings.push("matchday_results_source_missing");

  const playerRatings = buildPlayerRatingContractMap(gameState);
  const playerPerformances = buildPlayerSeasonPerformanceMap(gameState);
  const playersById = new Map(gameState.players.map((player) => [player.id, player]));
  const rostersByPlayerId = new Map(gameState.rosters.map((entry) => [entry.playerId, entry]));
  const teamsById = new Map(gameState.teams.map((team) => [team.teamId, team]));

  const topPlayers = [...playerPerformances.entries()]
    .map(([playerId, performance]) => {
      const player = playersById.get(playerId);
      const roster = rostersByPlayerId.get(playerId);
      const team = roster ? teamsById.get(roster.teamId) : null;
      return {
        id: playerId,
        name: playerLabel(player),
        teamId: team?.teamId ?? null,
        teamName: teamLabel(team),
        value: performance.totalPoints,
        label: `${zahlDe(performance.totalPoints)} PPs · ${performance.mvpCount} MVP`,
        source: "player-season-performance",
      };
    })
    .filter((entry) => isFiniteNumber(Number(entry.value)))
    .sort((left, right) => (Number(right.value) || 0) - (Number(left.value) || 0))
    .slice(0, 5);

  const mvsLeader = [...playerRatings.values()]
    .filter((entry) => entry.sourceStatus.mvs === "ready" && entry.mvs != null)
    .sort((left, right) => (right.mvs ?? 0) - (left.mvs ?? 0))[0] ?? null;
  const ppsLeader = [...playerRatings.values()]
    .filter((entry) => entry.sourceStatus.ppsSeason === "ready" && entry.ppsSeason != null)
    .sort((left, right) => (right.ppsSeason ?? 0) - (left.ppsSeason ?? 0))[0] ?? null;

  const topDisciplinePerformances = buildDisciplineHighlights(gameState, resultIds);
  const dominantDisciplineWin = findDominantDisciplineWin(gameState, resultIds);
  const transferHighlights = buildTransferHighlights(gameState);
  const promisedRoleSignals = buildPromisedRoleSignals(gameState);
  const xpDevelopmentRankings = buildXpDevelopmentRankings(gameState);
  const objectiveSettlement = buildTeamSeasonObjectiveSettlement(gameState);
  if (promisedRoleSignals.length > 0) warnings.push("promised_role_usage_gap");
  if (xpDevelopmentRankings.missingFairSnapshot.length > 0) warnings.push("xp_development_before_after_snapshot_missing");
  if (objectiveSettlement.rows.length === 0) warnings.push("board_objective_settlement_missing");
  const teamHighlights = [
    ...buildTeamAxisHighlights(gameState),
    ...(dominantDisciplineWin ? [dominantDisciplineWin] : []),
  ].slice(0, 8);

  const awards: SeasonReviewAward[] = [];
  if (championTeam) {
    awards.push(makeAward({
      awardId: "champion",
      label: "Meister",
      category: "team",
      winnerType: "team",
      winnerId: championTeam.id,
      winnerName: championTeam.name,
      value: championTeam.value,
      reason: championTeam.label,
      source: championTeam.source,
    }));
  }
  if (topPlayers[0]) {
    awards.push(makeAward({
      awardId: "player_of_the_season",
      label: "Spieler der Saison",
      category: "player",
      winnerType: "player",
      winnerId: topPlayers[0].id,
      winnerName: topPlayers[0].name,
      value: topPlayers[0].value,
      reason: topPlayers[0].label,
      source: topPlayers[0].source,
    }));
  }
  // Regel `mvsErsatz` (nur neue Spiele): die Krone geht an die meisten Medaillenpunkte. Alte Spiele vergeben sie weiter nach MVS
  // (die Prägung liest sie), gezeigt wird sie dort nicht mehr (`sichtbareAwards`).
  const medaillenLeader = mvsErsatzFuer(gameState) === "neu" ? saisonMedaillenRangfolge(gameState, playerRatings)[0] ?? null : null;
  if (medaillenLeader) {
    awards.push(makeAward({
      awardId: "mvs_king",
      label: "Medaillen-Krone",
      category: "player",
      winnerType: "player",
      winnerId: medaillenLeader.playerId,
      winnerName: playerLabel(playersById.get(medaillenLeader.playerId)),
      value: medaillenLeader.punkte,
      reason: `${zahlDe(medaillenLeader.punkte)} Medaillenpunkte`,
      source: "medaillen-punkte",
    }));
  } else if (mvsLeader && mvsErsatzFuer(gameState) === "alt") {
    awards.push(makeAward({
      awardId: "mvs_king",
      label: "MVS-Krone",
      category: "player",
      winnerType: "player",
      winnerId: mvsLeader.playerId,
      winnerName: playerLabel(playersById.get(mvsLeader.playerId)),
      value: mvsLeader.mvs,
      reason: `${zahlDe(mvsLeader.mvs)} MVS`,
      source: "player-rating-contract.mvs",
    }));
  }
  if (ppsLeader) {
    awards.push(makeAward({
      awardId: "pps_king",
      label: "PP-Krone",
      category: "player",
      winnerType: "player",
      winnerId: ppsLeader.playerId,
      winnerName: playerLabel(playersById.get(ppsLeader.playerId)),
      value: ppsLeader.ppsSeason,
      reason: `${zahlDe(ppsLeader.ppsSeason)} PPs in der Saison`,
      source: "player-rating-contract.ppsSeason",
    }));
  }
  /**
   * DIE ALL-STARS DER VIER ACHSEN UND DER MVP — Ticket #41.
   *
   * CHRIS: „Und zwar für die einzelnen Bereiche wie POW SPE MEN SOC -> das sind quasi die All
   * Stars. OVR = MVP. Training und Most Improved Award."
   *
   * WARUM DAS HIER UND NICHT AN EINER NEUEN STELLE: `buildSeasonReview` ist die einzige Stelle,
   * an der Saison-Auszeichnungen entstehen. Eine zweite Ermittlung waere genau der Fehler, den
   * die halbe Ticketliste dieser Runde beschreibt — zwei Zahlen fuer dieselbe Sache.
   *
   * Die Achsen-PPs liegen fertig im Rating-Vertrag (`ppPow`/`ppSpe`/`ppMen`/`ppSoc`, gebildet
   * aus `pointsByArea`). Hier wird also NICHT gerechnet, sondern nur der Beste je Achse gesucht.
   *
   * `sourceStatus.ppsSeason` gilt fuer alle vier Achsen mit: sie stammen aus derselben
   * Punkte-Zusammenfassung. Ein Spieler ohne fertige Saison-PPs hat auch keine Achsen-PPs, und
   * eine Auszeichnung auf einem Ersatzwert waere schlimmer als keine.
   */
  const ACHSEN = [
    { key: "ppPow" as const, awardId: "all_star_pow", label: "POW-Stern", kurz: "POW" },
    { key: "ppSpe" as const, awardId: "all_star_spe", label: "SPE-Stern", kurz: "SPE" },
    { key: "ppMen" as const, awardId: "all_star_men", label: "MEN-Stern", kurz: "MEN" },
    { key: "ppSoc" as const, awardId: "all_star_soc", label: "SOC-Stern", kurz: "SOC" },
  ];
  for (const achse of ACHSEN) {
    const bester =
      [...playerRatings.values()]
        .filter((entry) => entry.sourceStatus.ppsSeason === "ready" && entry[achse.key] != null)
        .sort((links, rechts) => (Number(rechts[achse.key]) || 0) - (Number(links[achse.key]) || 0))[0] ?? null;
    if (!bester) continue;
    awards.push(makeAward({
      awardId: achse.awardId,
      label: achse.label,
      category: "player",
      winnerType: "player",
      winnerId: bester.playerId,
      winnerName: playerLabel(playersById.get(bester.playerId)),
      value: bester[achse.key],
      reason: `${zahlDe(bester[achse.key])} ${achse.kurz}-PPs der Saison`,
      source: `player-rating-contract.${achse.key}`,
    }));
  }

  /**
   * MVP UEBER OVR. Chris: „OVR = MVP".
   *
   * ABGRENZUNG zu `player_of_the_season`: der geht ueber die Saisonleistung
   * (`playerPerformances`), also was jemand GETAN hat. Der MVP geht ueber die Staerke am
   * Saisonende — wer ist der beste Spieler der Liga. Zwei verschiedene Fragen, und beide sollen
   * eine Antwort haben.
   *
   * Gelesen wird `ovrNormalized`, nicht ein Rohwert: nur die normalisierte Fassung ist ueber die
   * ganze Liga vergleichbar. Ohne fertige Quelle faellt die Auszeichnung aus.
   */
  const ovrLeader =
    [...playerRatings.values()]
      .filter((entry) => entry.sourceStatus.normalizedOvr === "ready" && entry.ovrNormalized != null)
      .sort((links, rechts) => (rechts.ovrNormalized ?? 0) - (links.ovrNormalized ?? 0))[0] ?? null;
  if (ovrLeader) {
    awards.push(makeAward({
      awardId: "mvp",
      label: "Wertvollster Spieler",
      category: "player",
      winnerType: "player",
      winnerId: ovrLeader.playerId,
      winnerName: playerLabel(playersById.get(ovrLeader.playerId)),
      value: ovrLeader.ovrNormalized,
      reason: `Gesamtstärke ${zahlDe(ovrLeader.ovrNormalized)}, der stärkste Spieler der Liga`,
      source: "player-rating-contract.ovrNormalized",
    }));
  }

  /**
   * TRAINING AWARD. Chris: „Training und Most Improved Award."
   *
   * ABGRENZUNG zu Most Improved, und sie ist der Grund fuer zwei getrennte Auszeichnungen:
   *   - MOST IMPROVED misst die FELDPOSITION ueber die Saison — wer ist im Wettbewerb nach vorne
   *     gezogen (siehe `most-improved-service.ts`, dort ausfuehrlich begruendet).
   *   - TRAINING misst den ATTRIBUT-Zuwachs aus der Saisonende-Entwicklung — wer hat am meisten
   *     dazugelernt.
   *
   * Das ist nicht dasselbe: ein Spieler kann stark zulegen und trotzdem im Feld stehenbleiben,
   * weil alle anderen auch zulegen. `buildXpDevelopmentRankings` liefert die Rangfolge bereits
   * fertig sortiert und beschraenkt auf faire Vergleiche (`fairSnapshot` — nur Spieler mit
   * Vorher-UND-Nachher-Stand, kein erfundener Startwert).
   */
  const trainingLeader = xpDevelopmentRankings.topImproved[0] ?? null;
  if (trainingLeader && trainingLeader.attributeDelta > 0) {
    awards.push(makeAward({
      awardId: "training_award",
      label: "Trainingspreis",
      category: "player",
      winnerType: "player",
      winnerId: trainingLeader.playerId,
      winnerName: trainingLeader.playerName,
      value: roundValue(trainingLeader.attributeDelta, 1),
      reason: `+${zahlDe(roundValue(trainingLeader.attributeDelta, 1))} Attributpunkte in der Saison`,
      source: "season-review.xpDevelopment.topImproved",
    }));
  }

  const bestTransfer = transferHighlights.find((entry) => entry.label === "bester Value-Kauf") ?? null;
  if (bestTransfer) {
    awards.push(makeAward({
      awardId: "best_transfer",
      label: "Bester Transfer",
      category: "transfer",
      winnerType: "player",
      winnerId: bestTransfer.playerId,
      winnerName: bestTransfer.playerName,
      value: bestTransfer.value,
      reason: `Meiste Leistung fürs Geld, bei ${bestTransfer.teamName ?? "—"}`,
      source: bestTransfer.source,
    }));
  }
  const disciplineMonster = topDisciplinePerformances[0] ?? null;
  if (disciplineMonster) {
    awards.push(makeAward({
      awardId: "discipline_monster",
      label: "Disziplin-Monster",
      category: "discipline",
      winnerType: "player",
      winnerId: disciplineMonster.playerId ?? disciplineMonster.id,
      winnerName: disciplineMonster.name,
      value: disciplineMonster.value,
      reason: disciplineMonster.label,
      source: disciplineMonster.source,
    }));
  }

  /**
   * Most Improved Player — der Aufsteiger der Saison.
   *
   * NICHT zu verwechseln mit `xpDevelopmentRankings.topImproved` weiter oben: das ist ein
   * Diagnose-Report ueber die XP-Ausgaben und misst, wer beim Saisonende-Ausbau die meisten
   * Attributpunkte GEKAUFT hat. Der zaehlt hier bewusst nicht — er speist sich aus
   * `playerProgressionEvents`, die erst im Schritt `player_development` entstehen, also NACH
   * `season_rewards`, wo diese Auszeichnung faellt. Zum Zeitpunkt der Ehrung ist er leer.
   *
   * Der Award misst stattdessen die Verbesserung, die in der Saison sichtbar war — siehe die
   * ausfuehrliche Begruendung in `most-improved-service.ts`. Dieselbe Rechnung traegt die
   * Bestenliste-Kategorie "Most Improved"; beide nehmen den Sieger aus
   * `resolveMostImprovedWinner`, damit Platz 1 der Liste und der Award-Sieger nicht
   * auseinanderlaufen koennen.
   */
  const mostImprovedRows = buildMostImprovedRows(gameState);
  const mostImproved = resolveMostImprovedWinner(mostImprovedRows);
  if (mostImproved) {
    awards.push(makeAward({
      awardId: "most_improved_player",
      label: "Aufsteiger der Saison",
      category: "player",
      winnerType: "player",
      winnerId: mostImproved.playerId,
      winnerName: mostImproved.name,
      value: mostImproved.delta,
      reason: `Feldposition ${zahlDe(mostImproved.earlyFieldPosition)} → ${zahlDe(mostImproved.lateFieldPosition)} (${formatMostImprovedValue(mostImproved.delta)})`,
      source: "most-improved-service.fieldPositionTrend",
    }));
  } else {
    warnings.push("most_improved_source_missing");
  }

  const storylines = [
    championTeam ? { storylineId: "champion-run", text: `${championTeam.name} beendet die Saison als Meister mit ${zahlDe(championTeam.value)} Punkten.`, source: championTeam.source } : null,
    topPlayers[0] ? { storylineId: "player-season-leader", text: `${topPlayers[0].name} war der prägendste Spieler der Saison (${topPlayers[0].label}).`, source: topPlayers[0].source } : null,
    dominantDisciplineWin ? { storylineId: "dominant-discipline-win", text: `${dominantDisciplineWin.name} lieferte den dominantesten Diszi-Sieg: ${dominantDisciplineWin.label}.`, source: dominantDisciplineWin.source } : null,
    transferHighlights[0] ? { storylineId: "transfer-headline", text: `${transferHighlights[0].playerName} war der Transfer-Aufmacher: ${transferHighlights[0].label}.`, source: transferHighlights[0].source } : null,
    promisedRoleSignals[0] ? { storylineId: "promised-role-gap", text: `${promisedRoleSignals[0].playerName} bekam als ${promisedRoleSignals[0].promisedRole} nur ${promisedRoleSignals[0].appearances}/${promisedRoleSignals[0].expectedAppearances} Einsätze.`, source: promisedRoleSignals[0].source } : null,
    mostImproved ? { storylineId: "most-improved-player", text: `${mostImproved.name} ist der Aufsteiger der Saison: von Feldposition ${zahlDe(mostImproved.earlyFieldPosition)} in der Hinrunde auf ${zahlDe(mostImproved.lateFieldPosition)} in der Rückrunde.`, source: "most-improved-service.fieldPositionTrend" } : null,
    xpDevelopmentRankings.topImproved[0] ? { storylineId: "xp-development-leader", text: `${xpDevelopmentRankings.topImproved[0].playerName} führt die XP-Entwicklung an (${xpDevelopmentRankings.topImproved[0].label}).`, source: xpDevelopmentRankings.topImproved[0].source } : null,
  ].filter((entry): entry is { storylineId: string; text: string; source: string } => Boolean(entry));

  return {
    championTeam,
    finalTable,
    topPlayers,
    topDisciplinePerformances,
    awards,
    storylines,
    transferHighlights,
    teamHighlights,
    objectiveSettlement,
    promisedRoleSignals,
    xpDevelopmentRankings,
    warnings,
  };
}
