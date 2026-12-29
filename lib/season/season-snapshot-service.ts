import { erwartungsBilanz } from "@/lib/season/erwartung-bilanz";
import { erinnerungsfotosFuerSnapshot } from "@/lib/feier/feier-spielstand";
import { playoffErgebnisFuer } from "@/lib/season/auf-abstieg";
import { preisVertragFuer } from "@/lib/marktwert/marktwert-spielstand";
import type {
  SeasonSnapshotGeneralManagerRecord,
  DisciplineCategory,
  GameState,
  SeasonSnapshotPlayerPerformanceRecord,
  SeasonSnapshotRecord,
  SeasonSnapshotTeamRecord,
  SeasonSnapshotTransferRecord,
  SeasonSnapshotAwardRecord,
} from "@/lib/data/olyDataTypes";
import { berechneTransferbuchungJeTeam } from "@/lib/season/transferbilanz-buchung";
import { buildSeasonReview } from "@/lib/season/season-review-service";
import { isSeasonCoverageComplete } from "@/lib/season/season-completion-state";
import { buildLeagueTierReconstruction } from "@/lib/season/league-history";
import { getLeagueOf, isLeagueSplitActive, type LeagueTier } from "@/lib/season/league-split";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { getSeasonDerivations } from "@/lib/foundation/get-season-derivations";
import { persistGameStateWithMaterializedDerivations } from "@/lib/foundation/materialize-season-derivations";
import { buildPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { buildTeamObjectiveOverview } from "@/lib/board/team-season-objectives-service";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { gmWechselDerSaison } from "@/lib/foundation/gm-story";
import {
  buildTeamDisciplineRankSnapshotRecords,
  findTeamStrengthRankCapture,
} from "@/lib/foundation/team-discipline-rank-engine";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { requireLocalPersistedSave } from "@/lib/persistence/resolve-local-save";
import type { PersistenceService } from "@/lib/persistence/types";
import { berechneOvrLigaJeSpieler } from "@/lib/season/ovr-liga-festschreiben";
import { baueKarriereArchiv, uebernimmKarriereArchiv } from "@/lib/season/karriere-archiv";
import { baueAttributStaende, baueTeamDisziplinBilanz, mitTeamDisziplinenBeiLigawechsel } from "@/lib/season/statistik-nachlass";
import {
  buildAllTimeTableFromSnapshots,
  resolveSeasonSnapshotTeamRecords,
  type SeasonSnapshotAllTimeRow,
} from "@/lib/season/season-snapshot-helpers";
import {
  buildSeasonInjuryDisciplineCounts,
  finalizeLaufbahnCounters,
  foldLaufbahnEntry,
  initLaufbahnAccumulator,
  type LaufbahnAccumulator,
} from "@/lib/season/player-discipline-laufbahn";
export { buildAllTimeTableFromSnapshots, resolveSeasonSnapshotTeamRecords } from "@/lib/season/season-snapshot-helpers";

export const SEASON_SNAPSHOT_CONFIRM_TOKEN = "CREATE_LOCAL_SEASON_SNAPSHOT";

export type SeasonSnapshotSource = "sqlite" | "prisma";

export type SeasonSnapshotCoverage = {
  totalMatchdays: number;
  resultAppliedMatchdays: number;
  standingsAppliedMatchdays: number;
  cashAppliedMatchdays: number;
  completedMatchdayIds: string[];
  missingResultMatchdayIds: string[];
  missingStandingsMatchdayIds: string[];
  missingCashMatchdayIds: string[];
};

export type SeasonSnapshotBuildResult = {
  ok: boolean;
  readOnly: true;
  source: SeasonSnapshotSource;
  dryRun: true;
  canCreate: boolean;
  seasonCompleted: boolean;
  duplicateDetected: boolean;
  sourceStatus: "mapped" | "partial" | "missing_source";
  saveId: string | null;
  seasonId: string;
  snapshot: SeasonSnapshotRecord;
  existingSnapshot: SeasonSnapshotRecord | null;
  allTimeTable: SeasonSnapshotAllTimeRow[];
  coverage: SeasonSnapshotCoverage;
  warnings: string[];
  blockingReasons: string[];
};

export type CreateSeasonSnapshotParams = {
  saveId: string;
  seasonId?: string;
  source?: SeasonSnapshotSource;
  dryRun?: boolean;
  execute?: boolean;
  confirm?: string;
  forceCreate?: boolean;
  replaceExisting?: boolean;
};

export type CreateSeasonSnapshotResult = SeasonSnapshotBuildResult & {
  applied: boolean;
};

function roundValue(value: number, digits = 1) {
  return Number(value.toFixed(digits));
}

function normalizeSource(source?: string): SeasonSnapshotSource {
  return source === "prisma" ? "prisma" : "sqlite";
}

// Audit S4: creating a season snapshot persists a new save row — an unresolved saveId must never
// silently snapshot "the active save" instead of the one actually requested. Throw instead.
function resolveLocalSave(persistence: PersistenceService, saveId: string) {
  return requireLocalPersistedSave(persistence, saveId).save;
}

function getRosterMarketValue(
  gameState: GameState,
  playerId: string,
  _currentValue?: number | null,
  _purchasePrice?: number | null,
  playerById = new Map(gameState.players.map((entry) => [entry.id, entry] as const)),
  rosterEntry = gameState.rosters.find((entry) => entry.playerId === playerId) ?? null,
) {
  const player = playerById.get(playerId) ?? null;
  // MARKTWERT-MODELL (21.12.): der Kaderwert zaehlt den neuen Marktwert (nur Stempel `neu`).
  return preisVertragFuer(gameState, player, rosterEntry).marketValue;
}

function buildDisciplineCategoryMap(gameState: GameState) {
  return new Map<string, DisciplineCategory>(
    gameState.disciplines.map((discipline) => [discipline.id, discipline.category] as const),
  );
}

function buildSeasonCoverage(gameState: GameState, seasonId: string): SeasonSnapshotCoverage {
  const matchdayIds = gameState.season.id === seasonId ? gameState.season.matchdayIds : [];
  const resultApplied = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((result) => result.seasonId === seasonId && result.status === "preview_applied")
      .map((result) => result.matchdayId),
  );
  const standingsApplied = new Set(
    (gameState.seasonState.standingsApplyLogs ?? [])
      .filter((log) => log.seasonId === seasonId)
      .map((log) => log.matchdayId),
  );
  const cashApplied = new Set(
    (gameState.seasonState.cashPrizeApplyLogs ?? [])
      .filter((log) => log.seasonId === seasonId)
      .map((log) => log.matchdayId),
  );
  const hasSeasonEndCashApply = cashApplied.size > 0;

  return {
    totalMatchdays: matchdayIds.length,
    resultAppliedMatchdays: matchdayIds.filter((matchdayId) => resultApplied.has(matchdayId)).length,
    standingsAppliedMatchdays: matchdayIds.filter((matchdayId) => standingsApplied.has(matchdayId)).length,
    cashAppliedMatchdays: hasSeasonEndCashApply
      ? matchdayIds.length
      : matchdayIds.filter((matchdayId) => cashApplied.has(matchdayId)).length,
    completedMatchdayIds: matchdayIds.filter(
      (matchdayId) =>
        resultApplied.has(matchdayId) && standingsApplied.has(matchdayId),
    ),
    missingResultMatchdayIds: matchdayIds.filter((matchdayId) => !resultApplied.has(matchdayId)),
    missingStandingsMatchdayIds: matchdayIds.filter((matchdayId) => !standingsApplied.has(matchdayId)),
    missingCashMatchdayIds: hasSeasonEndCashApply ? [] : matchdayIds.filter((matchdayId) => !cashApplied.has(matchdayId)),
  };
}

function buildSeasonResultIdSet(gameState: GameState, seasonId: string) {
  return new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((result) => result.seasonId === seasonId && result.status === "preview_applied")
      .map((result) => result.id),
  );
}

function buildSnapshotId(seasonId: string) {
  return `season-snapshot__${seasonId}`;
}

function buildSeasonSnapshotRecord(
  gameState: GameState,
  seasonId: string = gameState.season.id,
  saveId?: string | null,
): SeasonSnapshotRecord {
  const disciplineCategoryById = buildDisciplineCategoryMap(gameState);
  const disciplineById = new Map(gameState.disciplines.map((discipline) => [discipline.id, discipline] as const));
  const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
  const teamById = new Map(gameState.teams.map((team) => [team.teamId, team] as const));
  const derivations = saveId
    ? getSeasonDerivations({ gameState, saveId, seasonId })
    : null;
  const seasonPointsLedger = derivations?.ledger ?? buildSeasonPointsLedger(gameState, seasonId);
  const teamObjectiveOverview = buildTeamObjectiveOverview(gameState);
  const playerRatingsById = derivations?.ratingsById ?? buildPlayerRatingContractMap(gameState, seasonPointsLedger);
  const seasonResultIds = buildSeasonResultIdSet(gameState, seasonId);
  const coverage = buildSeasonCoverage(gameState, seasonId);
  const seasonMatchdayResults = (gameState.seasonState.matchdayResults ?? []).filter(
    (result) => result.seasonId === seasonId && result.status === "preview_applied",
  );
  const seasonDisciplineResults = (gameState.seasonState.disciplineResults ?? []).filter((result) =>
    seasonResultIds.has(result.matchdayResultId),
  );
  const seasonPlayerPerformances = (gameState.seasonState.playerDisciplinePerformances ?? []).filter((result) =>
    seasonResultIds.has(result.matchdayResultId),
  );
  const seasonDisciplineHighlights = (gameState.seasonState.disciplineHighlights ?? []).filter((highlight) =>
    seasonResultIds.has(highlight.matchdayResultId),
  );
  const seasonTransfers = gameState.transferHistory.filter((entry) => entry.seasonId === seasonId);
  const transferBuchungJeTeam = berechneTransferbuchungJeTeam({
    transferHistory: gameState.transferHistory,
    seasonId,
    teamIds: gameState.teams.map((team) => team.teamId),
    spieltageProSaison: gameState.season.matchdayIds?.length ?? null,
  });
  const warnings: string[] = [];

  if (coverage.totalMatchdays === 0) {
    warnings.push("No matchdays are configured for this season.");
  }
  if (coverage.missingResultMatchdayIds.length > 0) {
    warnings.push(`Missing result snapshots for: ${coverage.missingResultMatchdayIds.join(", ")}.`);
  }
  if (coverage.missingStandingsMatchdayIds.length > 0) {
    warnings.push(`Missing standings apply logs for: ${coverage.missingStandingsMatchdayIds.join(", ")}.`);
  }
  if (coverage.missingCashMatchdayIds.length > 0) {
    warnings.push(`Missing cash apply logs for: ${coverage.missingCashMatchdayIds.join(", ")}.`);
  }

  // TASK #158/#161, liga-split-plan.md 10.8: ohne aktiven Liga-Split (jeder Manager-Mode-/
  // Legacy-Save) `leagueTier` immer `null` -- `isGold`/`isLiga2Champion` unten bleiben dann
  // bit-identisch zu vor dieser Aenderung (`isGold: rank === 1`, `isLiga2Champion` immer `false`).
  const leagueSplitActiveForSnapshot = isLeagueSplitActive(gameState);
  // Die Liga, in der DIESE Saison gespielt wurde — nicht blind `leagueByTeamId`: wird der
  // Schnappschuss erst nach `league_movement` (neu) gebaut (z. B. `post_sell_fallback` beim
  // `next_season_setup`, nachdem der Cockpit-Lauf schon bewegt hat), beschreibt das Feld bereits die
  // Folgesaison. Ohne Bewegungsprotokoll fuer diese Saison ist das Ergebnis identisch zu `getLeagueOf`.
  const leagueTierOfThisSeason = buildLeagueTierReconstruction(gameState);
  const finalStandings: SeasonSnapshotTeamRecord[] = [...gameState.teams]
    .map((team) => {
      const standing = gameState.seasonState.standings[team.teamId] ?? null;
      const leagueTier = leagueSplitActiveForSnapshot
        ? ((leagueTierOfThisSeason(seasonId, team.teamId) as LeagueTier | null) ?? getLeagueOf(gameState, team.teamId))
        : null;
      const roster = gameState.rosters.filter((entry) => entry.teamId === team.teamId);
      const teamResults = seasonDisciplineResults.filter((entry) => entry.teamId === team.teamId);
      const teamPointSummary = seasonPointsLedger.teamSummariesByTeamId.get(team.teamId) ?? null;
      // Anzahl und Summen aus derselben Buchung wie `transferNet` — sonst stuende im Hover von Saison 1
      // „330 Kaeufe" neben einer leeren Transferbilanz.
      const transferBuchungDesTeams = transferBuchungJeTeam.get(team.teamId)?.transfer ?? null;
      const transferBuyCount = transferBuchungDesTeams?.anzahlKaeufe ?? 0;
      const transferSellCount = transferBuchungDesTeams?.anzahlVerkaeufe ?? 0;
      const rawScoreByArea = teamResults.reduce(
        (totals, entry) => {
          const category = disciplineCategoryById.get(entry.disciplineId);
          if (category === "power") totals.pow += entry.totalScore;
          if (category === "speed") totals.spe += entry.totalScore;
          if (category === "mental") totals.men += entry.totalScore;
          if (category === "social") totals.soc += entry.totalScore;
          return totals;
        },
        { pow: 0, spe: 0, men: 0, soc: 0 },
      );
      const disciplinePointsByArea = teamPointSummary
        ? {
            pow: teamPointSummary.pointsByArea.power,
            spe: teamPointSummary.pointsByArea.speed,
            men: teamPointSummary.pointsByArea.mental,
            soc: teamPointSummary.pointsByArea.social,
          }
        : rawScoreByArea;
      const disciplinePoints =
        teamResults.length > 0
          ? roundValue(
              teamPointSummary?.totalPoints ??
                teamResults.reduce((sum, entry) => sum + entry.totalScore, 0),
              1,
            )
          : null;
      const salaryEnd =
        roster.length > 0 ? roundValue(roster.reduce((sum, entry) => sum + entry.salary, 0), 2) : 0;
      const marketValueEnd =
        roster.length > 0
          ? roundValue(
              roster.reduce(
                (sum, entry) =>
                  sum + (getRosterMarketValue(gameState, entry.playerId, entry.currentValue, entry.purchasePrice, playerById) ?? 0),
                0,
              ),
              2,
            )
          : 0;
      // DIE EINE BUCHUNGSREGEL (Chris 18.11., `transferbilanz-buchung.ts`): das Fenster vor Saison N gehoert zu
      // Saison N, der Draft in Saison 1 ist Kaderaufbau. Vorher stand hier der Saldo aller Eintraege mit dieser
      // `seasonId` — in Saison 1 also Draft gegen Saisonende-Verkaeufe, und damit fast immer tief negativ.
      const buchung = transferBuchungJeTeam.get(team.teamId) ?? null;
      const transferBuyTotal = buchung?.transfer?.kaeufe ?? 0;
      const transferSellTotal = buchung?.transfer?.verkaeufe ?? 0;
      const rank = standing?.rank ?? null;
      const transferNet = buchung ? buchung.transferNet : null;

      return {
        teamId: team.teamId,
        teamCode: team.shortCode,
        teamName: team.name,
        rank,
        points: standing?.points ?? null,
        disciplinePoints,
        disciplinePointsByArea: {
          pow: teamResults.length > 0 ? roundValue(disciplinePointsByArea.pow, 1) : null,
          spe: teamResults.length > 0 ? roundValue(disciplinePointsByArea.spe, 1) : null,
          men: teamResults.length > 0 ? roundValue(disciplinePointsByArea.men, 1) : null,
          soc: teamResults.length > 0 ? roundValue(disciplinePointsByArea.soc, 1) : null,
        },
        cashEnd: team.cash ?? null,
        rosterEndPostSell: roster.length,
        rosterEnd: roster.length,
        rosterCountEnd: roster.length,
        salaryEnd,
        salaryTotalEnd: salaryEnd,
        marketValueEnd,
        marketValueTotalEnd: marketValueEnd,
        transferCount: transferBuyCount + transferSellCount,
        transferBuyCount,
        transferSellCount,
        transferBuyTotal: roundValue(transferBuyTotal, 2),
        transferSellTotal: roundValue(transferSellTotal, 2),
        transferNet,
        kaderaufbauNet: buchung?.kaderaufbauNet ?? null,
        kaderaufbauBuyTotal: buchung?.kaderaufbau?.kaeufe ?? null,
        kaderaufbauSellTotal: buchung?.kaderaufbau?.verkaeufe ?? null,
        kaderaufbauBuyCount: buchung?.kaderaufbau?.anzahlKaeufe ?? null,
        cashFc: standing?.cashFc ?? null,
        startplatz: standing?.startplatz ?? null,
        rankDiff: standing?.rankDiff ?? null,
        sponsorBasis: standing?.sponsorBasis ?? null,
        sponsorRank: standing?.sponsorRank ?? null,
        sponsorSeason: standing?.sponsorSeason ?? null,
        sponsorTotal: standing?.sponsorTotal ?? null,
        guv:
          standing?.guv ??
          (standing?.sponsorTotal != null && salaryEnd != null
            ? roundValue(standing.sponsorTotal - salaryEnd, 2)
            : null),
        cashTotal: standing?.cashTotal ?? team.cash ?? null,
        // TASK #158/#161, Chris' Entscheidung vom 18.10. (liga-split-plan.md 10.8, wörtlich Option
        // (a) "Liga-2-Platz-1 ist ein eigenständiger Titel, getrennt von Liga 1 ausgewiesen"): bei
        // aktivem Liga-Split ist `rank` LIGA-LOKAL (1..LEAGUE_SIZE je Liga, s. saisonstand-punkte-
        // nachbuchung.ts) — ohne diese Unterscheidung waeren ZWEI Teams (Liga-1- UND Liga-2-Erster)
        // `isGold`. `isGold` bedeutet deshalb seitdem ausschliesslich "Liga-1-/Gesamt-Meister";
        // der Liga-2-Erste bekommt den eigenen, getrennten Titel `isLiga2Champion`
        // ("Zweitliga-Meister"). `isSilver`/`isBronze` sind von Chris' Entscheidung NICHT betroffen
        // (10.8 spricht ausdrücklich nur von Rang 1/"Titel") und bleiben unveraendert rang-basiert.
        // Ohne Split (`leagueTier` immer `null`) ist alles hier bit-identisch zu vorher.
        isGold: rank === 1 && leagueTier !== "liga2",
        isLiga2Champion: rank === 1 && leagueTier === "liga2",
        isSilver: rank === 2,
        isBronze: rank === 3,
        isTop5: rank != null ? rank <= 5 : false,
        isTop10: rank != null ? rank <= 10 : false,
        avgRankContribution: rank,
        leagueTier,
      };
    })
    .sort((left, right) => {
      const leftRank = left.rank ?? Number.POSITIVE_INFINITY;
      const rightRank = right.rank ?? Number.POSITIVE_INFINITY;
      if (leftRank !== rightRank) {
        return leftRank - rightRank;
      }
      return (right.points ?? Number.NEGATIVE_INFINITY) - (left.points ?? Number.NEGATIVE_INFINITY);
    });

  const rosterByPlayerId = new Map(gameState.rosters.map((entry) => [entry.playerId, entry] as const));
  // OVR AUF DER SKALA UNSERER LIGA (Chris, 20.12.): am Saisonende je Spieler festgeschrieben, ungekappt, auch fuer Spieler im Ausland.
  const ovrLigaJeSpieler = berechneOvrLigaJeSpieler(gameState, playerRatingsById);
  // DISZIPLIN-LAUFBAHN (Q2): einmal je Saison vorberechnet, nicht je Performance-Zeile —
  // `resolveInjuryMatchdayDisciplines` liest die Einsatzliste des betroffenen Spieltags, das lohnt
  // sich nicht pro Zeile neu. S. `lib/season/player-discipline-laufbahn.ts`.
  const seasonInjuryDisciplineCounts = buildSeasonInjuryDisciplineCounts(gameState, seasonId);
  const playerPerformances: SeasonSnapshotPlayerPerformanceRecord[] = Array.from(
    seasonPlayerPerformances.reduce((map, entry) => {
      const player = playerById.get(entry.playerId) ?? null;
      const team = teamById.get(entry.teamId) ?? null;
      const disciplineLabel =
        disciplineById.get(entry.disciplineId)?.name ?? entry.disciplineId;
      const current = map.get(entry.playerId) ?? {
        playerId: entry.playerId,
        playerName: player?.name ?? entry.playerId,
        teamId: team?.teamId ?? null,
        teamCode: team?.shortCode ?? null,
        teamName: team?.name ?? null,
        appearances: 0,
        totalContribution: 0,
        totalFinalScore: 0,
        totalPoints: 0,
        top10Count: 0,
        mvpCount: 0,
        bestDisciplineId: null as string | null,
        bestDisciplineLabel: null as string | null,
        bestDisciplineScore: null as number | null,
        teamBreakdown: new Map<string, { teamId: string | null; teamCode: string | null; teamName: string | null; appearances: number; totalPoints: number }>(),
        disciplineBreakdown: new Map<
          string,
          { disciplineId: string; disciplineName: string; appearances: number; totalContribution: number; totalFinalScore: number; laufbahn: LaufbahnAccumulator }
        >(),
      };
      const normalizedPoints = seasonPointsLedger.pointEntriesByPerformanceId.get(entry.id)?.points ?? entry.scoreContribution;

      current.appearances += 1;
      current.totalContribution += normalizedPoints;
      current.totalFinalScore += entry.finalPlayerScore;
      current.totalPoints += normalizedPoints;
      current.top10Count += entry.isTop10 ? 1 : 0;
      current.mvpCount += entry.isMvpCandidate ? 1 : 0;
      if ((current.bestDisciplineScore ?? Number.NEGATIVE_INFINITY) < entry.finalPlayerScore) {
        current.bestDisciplineScore = entry.finalPlayerScore;
        current.bestDisciplineId = entry.disciplineId;
        current.bestDisciplineLabel = disciplineLabel;
      }

      const breakdown = current.disciplineBreakdown.get(entry.disciplineId) ?? {
        disciplineId: entry.disciplineId,
        disciplineName: disciplineLabel,
        appearances: 0,
        totalContribution: 0,
        totalFinalScore: 0,
        laufbahn: initLaufbahnAccumulator(),
      };
      breakdown.appearances += 1;
      breakdown.totalContribution += normalizedPoints;
      breakdown.totalFinalScore += entry.finalPlayerScore;
      breakdown.laufbahn = foldLaufbahnEntry(breakdown.laufbahn, entry);
      current.disciplineBreakdown.set(entry.disciplineId, breakdown);

      const teamBreakdownKey = entry.teamId ?? "unknown-team";
      const teamBreakdown = current.teamBreakdown.get(teamBreakdownKey) ?? {
        teamId: team?.teamId ?? entry.teamId ?? null,
        teamCode: team?.shortCode ?? null,
        teamName: team?.name ?? null,
        appearances: 0,
        totalPoints: 0,
      };
      teamBreakdown.appearances += 1;
      teamBreakdown.totalPoints += normalizedPoints;
      current.teamBreakdown.set(teamBreakdownKey, teamBreakdown);

      current.teamId = team?.teamId ?? current.teamId;
      current.teamCode = team?.shortCode ?? current.teamCode;
      current.teamName = team?.name ?? current.teamName;
      map.set(entry.playerId, current);
      return map;
    }, new Map<string, {
      playerId: string;
      playerName: string;
      teamId: string | null;
      teamCode: string | null;
      teamName: string | null;
      appearances: number;
      totalContribution: number;
      totalFinalScore: number;
      totalPoints: number;
      top10Count: number;
      mvpCount: number;
      bestDisciplineId: string | null;
      bestDisciplineLabel: string | null;
      bestDisciplineScore: number | null;
      teamBreakdown: Map<string, { teamId: string | null; teamCode: string | null; teamName: string | null; appearances: number; totalPoints: number }>;
      disciplineBreakdown: Map<
        string,
        { disciplineId: string; disciplineName: string; appearances: number; totalContribution: number; totalFinalScore: number; laufbahn: LaufbahnAccumulator }
      >;
    }>()).values(),
  )
    .map((entry) => {
      const player = playerById.get(entry.playerId) ?? null;
      const rosterEntry = rosterByPlayerId.get(entry.playerId) ?? null;
      const rating = playerRatingsById.get(entry.playerId) ?? null;
      const economy = player
        ? resolvePlayerEconomyContract({ playerId: player.id, player, rosterEntry })
        : null;
      const saleBreakdown =
        player && rosterEntry
          ? buildTransfermarktSaleFactorBreakdown(gameState, player, rosterEntry, { saveId: saveId ?? null })
          : null;

      return {
        playerId: entry.playerId,
        playerName: entry.playerName,
        teamId: entry.teamId,
        teamCode: entry.teamCode,
        teamName: entry.teamName,
        seasonId,
        appearances: entry.appearances,
        totalContribution: roundValue(entry.totalContribution, 1),
        totalPoints: roundValue(entry.totalPoints, 1),
        averageContribution: roundValue(entry.totalContribution / entry.appearances, 1),
        averageFinalScore: roundValue(entry.totalFinalScore / entry.appearances, 1),
        powPoints: rating?.ppPow ?? null,
        spePoints: rating?.ppSpe ?? null,
        menPoints: rating?.ppMen ?? null,
        socPoints: rating?.ppSoc ?? null,
        ovr: rating?.ovrNormalized ?? null,
        ...(ovrLigaJeSpieler.has(entry.playerId) ? { ovrLiga: ovrLigaJeSpieler.get(entry.playerId) } : {}),
        ovrRank: rating?.ovrRank ?? null,
        pps: rating?.ppsSeason ?? roundValue(entry.totalPoints, 1),
        ppsRank: rating?.ppsSeasonRank ?? null,
        mvs: rating?.mvs ?? null,
        mvsRank: rating?.mvsRank ?? null,
        marketValue: economy?.marketValue ?? rosterEntry?.currentValue ?? rosterEntry?.purchasePrice ?? null,
        purchasePrice: rosterEntry?.purchasePrice ?? null,
        projectedSellValue: saleBreakdown?.salePrice ?? null,
        projectedSellFactor: saleBreakdown?.saleFactor ?? null,
        saleFactorBracket: saleBreakdown?.bracket ?? null,
        saleFactorRankInBracket: saleBreakdown?.rankInBracket ?? null,
        saleFactorBracketSize: saleBreakdown?.bracketGroupSize ?? null,
        salary: economy?.salary ?? rosterEntry?.salary ?? null,
        contractLength: economy?.contractLength ?? rosterEntry?.contractLength ?? null,
        promisedRole: rosterEntry?.promisedRole ?? null,
        top10Count: entry.top10Count,
        mvpCount: entry.mvpCount,
        bestDisciplineId: entry.bestDisciplineId,
        bestDisciplineLabel: entry.bestDisciplineLabel,
        bestDisciplineScore: entry.bestDisciplineScore != null ? roundValue(entry.bestDisciplineScore, 1) : null,
        teamBreakdown: Array.from(entry.teamBreakdown.values())
          .map((teamEntry) => ({
            teamId: teamEntry.teamId,
            teamCode: teamEntry.teamCode,
            teamName: teamEntry.teamName,
            appearances: teamEntry.appearances,
            totalPoints: roundValue(teamEntry.totalPoints, 1),
          }))
          .sort((left, right) => (right.totalPoints ?? Number.NEGATIVE_INFINITY) - (left.totalPoints ?? Number.NEGATIVE_INFINITY)),
        disciplineBreakdown: Array.from(entry.disciplineBreakdown.values())
          .map((discipline) => ({
            disciplineId: discipline.disciplineId,
            disciplineName: discipline.disciplineName,
            appearances: discipline.appearances,
            totalContribution: roundValue(discipline.totalContribution, 1),
            averageContribution: roundValue(discipline.totalContribution / discipline.appearances, 1),
            averageFinalScore: roundValue(discipline.totalFinalScore / discipline.appearances, 1),
            // DISZIPLIN-LAUFBAHN (Q2): einmalig beim Saisonabschluss gefaltet, nie waehrend der
            // Saison inkrementiert -- s. Kommentar an `LaufbahnAccumulator`-Nutzung oben und an
            // `SeasonSnapshotPlayerDisciplineBreakdownRecord.laufbahn`.
            laufbahn: finalizeLaufbahnCounters(
              discipline.laufbahn,
              seasonInjuryDisciplineCounts.get(entry.playerId)?.get(discipline.disciplineId),
            ),
          }))
          .sort((left, right) => (right.totalContribution ?? Number.NEGATIVE_INFINITY) - (left.totalContribution ?? Number.NEGATIVE_INFINITY)),
        warnings: entry.teamId == null ? ["player_team_missing_in_snapshot"] : [],
      };
    })
    .sort((left, right) => {
      if ((right.totalContribution ?? Number.NEGATIVE_INFINITY) !== (left.totalContribution ?? Number.NEGATIVE_INFINITY)) {
        return (right.totalContribution ?? Number.NEGATIVE_INFINITY) - (left.totalContribution ?? Number.NEGATIVE_INFINITY);
      }
      return left.playerName.localeCompare(right.playerName, "de");
    });

  const transferSnapshots: SeasonSnapshotTransferRecord[] = seasonTransfers
    .map((entry) => {
      const amountDeltaToMarketValue =
        entry.marketValue != null && Number.isFinite(entry.marketValue) && entry.fee != null && Number.isFinite(entry.fee)
          ? roundValue(entry.fee - entry.marketValue, 2)
          : null;
      const amountMarketValueFactor =
        entry.marketValue != null && Number.isFinite(entry.marketValue) && entry.marketValue > 0 && entry.fee != null && Number.isFinite(entry.fee)
          ? roundValue(entry.fee / entry.marketValue, 3)
          : null;

      return {
        transferId: entry.id,
        seasonId: entry.seasonId,
        matchdayId: entry.matchdayId ?? null,
        phase: entry.phase ?? null,
        playerId: entry.playerId,
        playerName: playerById.get(entry.playerId)?.name ?? entry.playerId,
        fromTeamId: entry.fromTeamId,
        fromTeamName: entry.fromTeamId ? teamById.get(entry.fromTeamId)?.name ?? null : null,
        toTeamId: entry.toTeamId,
        toTeamName: entry.toTeamId ? teamById.get(entry.toTeamId)?.name ?? null : null,
        type: entry.transferType,
        amount: entry.fee,
        salary: entry.salary,
        marketValue: entry.marketValue,
        amountDeltaToMarketValue,
        amountMarketValueFactor,
        contractLength: entry.remainingContractLength,
        source: "local_transfer_history",
        happenedAt: entry.happenedAt,
      };
    })
    .sort((left, right) => left.transferId.localeCompare(right.transferId, "de"));
  const gmAssignments = gameState.teams
    .map((team) => {
      const generalManager = getTeamGeneralManager(gameState, team.teamId);
      if (!generalManager) return null;
      const boardConfidence = teamObjectiveOverview.boardConfidence[team.teamId] ?? null;
      return {
        teamId: team.teamId,
        teamCode: team.shortCode,
        teamName: team.name,
        gmId: generalManager.profile.gmId,
        gmName: generalManager.profile.name,
        gmTitle: generalManager.profile.title,
        gmArchetype: generalManager.profile.archetype,
        assignedSeasonId: generalManager.assignment.assignedSeasonId,
        // A5: Vorgänger und Grund nur in der Saison des Wechsels, sonst stünde „Nachfolger von“ in jeder Folgesaison.
        ...(gmWechselDerSaison(generalManager.assignment, seasonId) as Pick<SeasonSnapshotGeneralManagerRecord, "source" | "previousGmId" | "dismissalReason">),
        influencePct: generalManager.assignment.influencePct,
        boardConfidenceValue: boardConfidence?.value ?? null,
        boardPressure: boardConfidence?.pressure ?? null,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .sort((left, right) => left.teamName.localeCompare(right.teamName, "de"));

  const seasonCompleted = isSeasonCoverageComplete(coverage);
  const sourceStatus: SeasonSnapshotRecord["sourceStatus"] = seasonCompleted
    ? "mapped"
    : coverage.completedMatchdayIds.length > 0
      ? "partial"
      : "missing_source";
  const archivedAt = new Date().toISOString();
  /**
   * Teamstärke-Ränge: den bei der LETZTEN SPIELTAGSWERTUNG festgehaltenen Satz übernehmen, nicht
   * neu aus dem Live-Kader rechnen. GEMELDET VON CHRIS: „die snapshots für die ranking änderungen
   * [müssen] sich auf den season 1 lauf beziehen vor verkäufen! da ist N-N zb 32. … das kann nicht
   * der stand während der saison gewesen sein" — im echten Spielstand lagen zwischen letztem
   * Spieltag und Saisonabschluss vier Tage und 49 Verkäufe; der Live-Kader zum Abschluss war der
   * Nach-Ausverkauf-Stand. Rückfall für Spielstände ohne festgehaltenen Satz bleibt die bisherige
   * Live-Rechnung — dann sagt es der Herkunftsvermerk (`season_end_live`).
   */
  const teamStrengthRankCapture = findTeamStrengthRankCapture(gameState, seasonId);
  const teamDisciplineRankSnapshots = teamStrengthRankCapture
    ? structuredClone(teamStrengthRankCapture.records)
    : buildTeamDisciplineRankSnapshotRecords(gameState);
  const teamDisciplineRankSnapshotMeta: SeasonSnapshotRecord["teamDisciplineRankSnapshotMeta"] =
    teamStrengthRankCapture
      ? {
          source: "matchday_capture",
          matchdayId: teamStrengthRankCapture.matchdayId,
          capturedAt: teamStrengthRankCapture.capturedAt,
        }
      : {
          source: "season_end_live",
          matchdayId: null,
          capturedAt: archivedAt,
        };

  /**
   * Die Auszeichnungen dieser Saison — aus derselben Stelle, die sie auch dem Saisonrueckblick
   * liefert. Scheitert sie (unvollstaendiger Spielstand), bleibt die Liste leer und der
   * Schnappschuss traegt das Feld gar nicht; ein kaputter Rueckblick darf den Schnappschuss
   * nicht mitreissen.
   */
  const seasonAwards: SeasonSnapshotAwardRecord[] = (() => {
    try {
      return buildSeasonReview(gameState)
        .awards.filter((award) => award.winnerType === "player")
        .map((award) => ({
          awardId: award.awardId,
          label: award.label,
          category: award.category,
          winnerType: award.winnerType,
          winnerId: award.winnerId,
          winnerName: award.winnerName,
          value: award.value,
          reason: award.reason,
        }));
    } catch {
      return [];
    }
  })();

  const erinnerungsfotos = (() => {
    try {
      return erinnerungsfotosFuerSnapshot(gameState, seasonId, finalStandings, seasonPointsLedger);
    } catch {
      // Ein Fehler beim Foto darf den Schnappschuss nie mitreissen (wie bei den Auszeichnungen oben).
      return [];
    }
  })();

  // Spieler OHNE Einsatzzeile (Bank, Ausland): nur wer auf einem Kader oder im Ausland unter Vertrag steht, damit der Schnappschuss klein bleibt.
  const ohneEinsatz = (() => {
    const mitEinsatz = new Set(playerPerformances.map((zeile) => zeile.playerId));
    const unterVertrag = new Set<string>(gameState.rosters.map((eintrag) => eintrag.playerId));
    for (const team of gameState.schattenWelt?.teams ?? []) for (const vertrag of team.spieler) unterVertrag.add(vertrag.p);
    const karte: Record<string, number> = {};
    for (const id of unterVertrag) {
      const wert = ovrLigaJeSpieler.get(id);
      if (!mitEinsatz.has(id) && wert != null) karte[id] = wert;
    }
    return Object.keys(karte).length > 0 ? karte : null;
  })();
  const ovrLigaOhneEinsatz = ohneEinsatz;

  // KARRIERE-ARCHIV (22.12.): Auslandssaison, Bank und Podest-Spieltage; reine Anzeige, ein Fehler darf den Schnappschuss nie mitreissen.
  const karriereArchiv = (() => {
    try {
      return baueKarriereArchiv({ gameState, seasonId, ledger: seasonPointsLedger.pointEntries, mitEinsatz: new Set(playerPerformances.map((zeile) => zeile.playerId)) });
    } catch {
      return undefined;
    }
  })();

  // BILANZ JE TEAM UND DISZIPLIN (22.12.): die Einzelzeilen fallen beim Verdichten weg; ein Fehler darf den Schnappschuss nie mitreissen.
  const teamDisziplinBilanz = (() => {
    try {
      return baueTeamDisziplinBilanz(gameState, seasonDisciplineResults, saveId);
    } catch {
      return undefined;
    }
  })();

  // LIGA 1 / LIGA 2 (22.12.): wer mitten in der Saison die Liga gewechselt hat, bekommt seine Disziplinen zusätzlich je Team.
  const zeilenMitLigawechsel = mitTeamDisziplinenBeiLigawechsel(
    playerPerformances,
    seasonPlayerPerformances,
    new Map(finalStandings.map((row) => [row.teamId, row.leagueTier] as const)),
    (entry) => seasonPointsLedger.pointEntriesByPerformanceId.get(entry.id)?.points ?? entry.scoreContribution,
  );

  const erwartung = erwartungsBilanz(
    seasonPlayerPerformances,
    new Map(seasonMatchdayResults.map((r) => [r.id, r.matchdayId])),
    gameState.seasonState.injuryEvents ?? [],
    seasonId,
  ).filter((z) => z.verglichen > 0);

  return {
    snapshotId: buildSnapshotId(seasonId),
    seasonId,
    seasonName: gameState.season.name,
    createdAt: archivedAt,
    archivedAt,
    source: "local",
    status: seasonCompleted ? "completed" : coverage.completedMatchdayIds.length > 0 ? "partial" : "dry_run",
    sourceStatus,
    finalStandings,
    teamSnapshots: finalStandings,
    // WERTUNGSSKALEN (18.11.): nur der gueltige Stempel DIESER Saison wandert ins Archiv.
    wertungsSkalen:
      gameState.seasonState.wertungsSkalen?.seasonId === seasonId ? { ...gameState.seasonState.wertungsSkalen } : null,
    matchdayResults: structuredClone(seasonMatchdayResults),
    disciplineResults: structuredClone(seasonDisciplineResults),
    // Die Zusatzfelder des Reiters „Leistung“ (`erwartetePp`, `wertTeile`) gelten nur für die laufende Saison und wandern nicht ins Archiv.
    playerDisciplinePerformances: structuredClone(seasonPlayerPerformances.map(({ erwartetePp: _ep, wertTeile: _wt, ...zeile }) => zeile)),
    disciplineHighlights: structuredClone(seasonDisciplineHighlights),
    playerPerformances: zeilenMitLigawechsel,
    ...(ovrLigaOhneEinsatz ? { ovrLigaOhneEinsatz } : {}),
    ...(karriereArchiv ? { karriereArchiv } : {}),
    ...(erwartung.length ? { erwartungsBilanz: erwartung } : {}),
    ...(teamDisziplinBilanz ? { teamDisziplinBilanz } : {}),
    // `playerPerformanceSnapshots` stand hier bis 2026-08-11 als byte-identischer Zwilling
    // DERSELBEN Variablen daneben (im Live-Spielstand 333 Eintraege, 647 KB, doppelt). Alle
    // Lesestellen fuehren beide Arrays zusammen und bevorzugen das Pflichtfeld — der Zwilling
    // trug also nichts bei. Er wird nicht mehr geschrieben; alte Schnappschuesse, in denen NUR
    // das Altfeld gefuellt ist, werden weiter gelesen.
    transferSnapshots,
    gmAssignments,
    /**
     * DIE AUSZEICHNUNGEN BLEIBEN LIEGEN — Ticket #41.
     *
     * `buildSeasonReview` ermittelt sie beim Saisonabschluss, und bis hierher wurden sie
     * NIRGENDS abgelegt: mit dem Saisonwechsel waren sie weg. Ein Spieler konnte MVP gewesen
     * sein, ohne dass es eine Saison spaeter noch irgendwo stand — waehrend Chris ausdruecklich
     * darum bat, „dass man auch später direkt sieht ah der spieler gehört [dazu]".
     *
     * NUR SPIELER-AUSZEICHNUNGEN werden gespeichert: das Ziel ist das Spielerprofil.
     * Team-Auszeichnungen (Champion) stehen ohnehin in der Abschlusstabelle desselben
     * Schnappschusses; sie hier zu doppeln waere eine zweite Wahrheit ueber denselben Titel.
     *
     * Faellt die Ermittlung aus, bleibt das Feld WEG statt leer. Eine leere Liste hiesse „diese
     * Saison hatte keine Auszeichnungen", und das waere gelogen.
     */
    seasonAwards: seasonAwards.length > 0 ? seasonAwards : undefined,
    // ERINNERUNGSFOTOS (29.11., lib/feier/): Datensaetze der Saisonende-Feier, geschrieben im Saisonabschluss vor dem Kaderumbau der neuen
    // Saison. Fehlt das Feld, war die Feier-Regel dieser Saison aus. Der Schnappschuss wird nie neu gebaut (Idempotenz), das Foto bleibt.
    erinnerungsfotos: erinnerungsfotos.length > 0 ? erinnerungsfotos : undefined,
    // AUFSTIEG_PLAYOFF (22.12.): die Duelle dieser Saison wandern ins Archiv (Historie, Feier, ewige Tabelle).
    ...(playoffErgebnisFuer(gameState, seasonId) ? { playoff: playoffErgebnisFuer(gameState, seasonId)! } : {}),
    // AWARDS UND MEDAILLEN IM ARCHIV (29.11.): die Vergaben DIESER Saison wandern mit dem Schnappschuss ins Archiv, sonst waeren sie mit
    // dem naechsten Saisonwechsel (neue Vergabe ueberschreibt die alte) weg. Fehlt eine Vergabe (Regel aus), fehlt das Feld.
    awardsVergabe:
      gameState.seasonState.awardsVergabe?.seasonId === seasonId ? structuredClone(gameState.seasonState.awardsVergabe) : undefined,
    medaillenVergabe:
      gameState.seasonState.medaillenVergabe?.seasonId === seasonId ? structuredClone(gameState.seasonState.medaillenVergabe) : undefined,
    teamDisciplineRankSnapshots,
    teamDisciplineRankSnapshotMeta,
    warnings,
  };
}

export function buildSeasonSnapshot(
  gameState: GameState,
  seasonId: string = gameState.season.id,
  saveId?: string | null,
): SeasonSnapshotRecord {
  return buildSeasonSnapshotRecord(gameState, seasonId, saveId);
}

export function upsertSeasonSnapshotRecord(
  snapshots: SeasonSnapshotRecord[] | undefined,
  snapshot: SeasonSnapshotRecord,
): SeasonSnapshotRecord[] {
  const existing = snapshots ?? [];
  const next = existing.filter((entry) => entry.seasonId !== snapshot.seasonId);
  next.push(snapshot);
  return next.sort((left, right) => left.seasonId.localeCompare(right.seasonId, "de"));
}

export function getSeasonSnapshots(gameState: GameState) {
  return [...(gameState.seasonState.seasonSnapshots ?? [])].sort((left, right) =>
    right.seasonId.localeCompare(left.seasonId, "de"),
  );
}

export function getLatestSeasonSnapshot(gameState: GameState) {
  return getSeasonSnapshots(gameState)[0] ?? null;
}

function parseSeasonNumber(seasonId: string) {
  return Number(seasonId.match(/(\d+)$/)?.[1] ?? 1);
}

function resolvePreviousSeasonId(seasonId: string) {
  const seasonNumber = parseSeasonNumber(seasonId);
  if (seasonNumber <= 1) return null;
  return `season-${seasonNumber - 1}`;
}

function buildTeamEntryEconomyFromGameState(
  gameState: GameState,
  teamId: string,
  playerById = new Map(gameState.players.map((player) => [player.id, player] as const)),
) {
  const roster = gameState.rosters.filter((entry) => entry.teamId === teamId);
  const salaryEnd =
    roster.length > 0 ? roundValue(roster.reduce((sum, entry) => sum + entry.salary, 0), 2) : 0;
  const marketValueEnd =
    roster.length > 0
      ? roundValue(
          roster.reduce(
            (sum, entry) =>
              sum + (getRosterMarketValue(gameState, entry.playerId, entry.currentValue, entry.purchasePrice, playerById) ?? 0),
            0,
          ),
          2,
        )
      : 0;
  /**
   * `cashEnd`/`cashTotal` bleiben UNANGETASTET. `cashEnd` ist der wahre Saison-Endstand und die
   * Bezugsgroesse des Abgleichs (`getSnapshotCashByTeam`); wird er mit dem Stand nach den
   * Preseason-Ausgaben ueberschrieben, rechnet der Abgleich diese Ausgaben doppelt und meldet ein
   * falsches `cash_reconciliation_delta_hard`.
   *
   * Der Eintrittsstand, den Chris fuer die ewige Tabelle und die Finanzen sehen will („die
   * snapshots für Cash und Marktwert sollen ja auch erst am anfang der Saison nach den Käufen
   * stattfinden"), steht deshalb daneben in `cashEntry` — dieselbe Trennung, die es fuer den
   * Marktwert mit `marketValueSeasonEnd` schon gibt.
   */
  const team = gameState.teams.find((entry) => entry.teamId === teamId) ?? null;
  const cashEntry = team && Number.isFinite(team.cash) ? roundValue(team.cash, 2) : null;
  return {
    rosterEnd: roster.length,
    rosterCountEnd: roster.length,
    salaryEnd,
    salaryTotalEnd: salaryEnd,
    marketValueEnd,
    marketValueTotalEnd: marketValueEnd,
    cashEntry,
  };
}

/** Refresh the previous season snapshot's roster/cash/salary with post-preseason-buy entry state. */
export function patchCompletedSeasonSnapshotAfterPreseasonBuy(
  gameState: GameState,
  currentSeasonId: string = gameState.season.id,
): { gameState: GameState; patched: boolean; completedSeasonId: string | null; warnings: string[] } {
  const completedSeasonId = resolvePreviousSeasonId(currentSeasonId);
  if (!completedSeasonId) {
    return { gameState, patched: false, completedSeasonId: null, warnings: [] };
  }

  const snapshots = gameState.seasonState.seasonSnapshots ?? [];
  const snapshotIndex = snapshots.findIndex((entry) => entry.seasonId === completedSeasonId);
  if (snapshotIndex < 0) {
    return {
      gameState,
      patched: false,
      completedSeasonId,
      warnings: [`season_snapshot_missing_for_patch:${completedSeasonId}`],
    };
  }

  const snapshot = snapshots[snapshotIndex]!;
  const teamRecords = resolveSeasonSnapshotTeamRecords(snapshot);
  const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
  const patchedTeams = teamRecords.map((teamRecord) => {
    const entry = buildTeamEntryEconomyFromGameState(gameState, teamRecord.teamId, playerById);
    const rosterEndPostSell = teamRecord.rosterEndPostSell ?? teamRecord.rosterEnd ?? entry.rosterEnd;
    return {
      ...teamRecord,
      rosterEndPostSell,
      ...entry,
    };
  });

  const patchedSnapshot: SeasonSnapshotRecord = {
    ...snapshot,
    finalStandings: patchedTeams,
    teamSnapshots: patchedTeams,
    entryRosterPatchedAt: new Date().toISOString(),
    entryRosterPatchedFromSeasonId: currentSeasonId,
    warnings: Array.from(
      new Set([
        ...(snapshot.warnings ?? []),
        `entry_roster_patched_after_preseason:${currentSeasonId}`,
      ]),
    ),
  };

  const nextSnapshots = [...snapshots];
  nextSnapshots[snapshotIndex] = patchedSnapshot;

  return {
    gameState: {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        seasonSnapshots: nextSnapshots,
      },
    },
    patched: true,
    completedSeasonId,
    warnings: [],
  };
}

export function buildSeasonSnapshotDryRun(
  gameState: GameState,
  input?: {
    saveId?: string | null;
    seasonId?: string;
  },
): SeasonSnapshotBuildResult {
  const seasonId = input?.seasonId ?? gameState.season.id;
  const coverage = buildSeasonCoverage(gameState, seasonId);
  const snapshot = buildSeasonSnapshotRecord(gameState, seasonId, input?.saveId ?? null);
  const existingSnapshot =
    (gameState.seasonState.seasonSnapshots ?? []).find((entry) => entry.seasonId === seasonId) ?? null;
  const seasonCompleted = isSeasonCoverageComplete(coverage);
  const warnings = Array.from(new Set(snapshot.warnings));
  const blockingReasons: string[] = [];

  if (!seasonCompleted) {
    blockingReasons.push("season_not_completed_for_snapshot");
  }
  if (existingSnapshot) {
    blockingReasons.push("duplicate_season_snapshot");
  }

  return {
    ok: blockingReasons.length === 0,
    readOnly: true,
    source: "sqlite",
    dryRun: true,
    canCreate: blockingReasons.length === 0,
    seasonCompleted,
    duplicateDetected: existingSnapshot != null,
    sourceStatus: snapshot.sourceStatus ?? "missing_source",
    saveId: input?.saveId ?? null,
    seasonId,
    snapshot: {
      ...snapshot,
      status: seasonCompleted ? "completed" : "dry_run",
    },
    existingSnapshot,
    allTimeTable: buildAllTimeTableFromSnapshots(
      existingSnapshot
        ? upsertSeasonSnapshotRecord(gameState.seasonState.seasonSnapshots, snapshot)
        : [...(gameState.seasonState.seasonSnapshots ?? []), snapshot],
      gameState.teams,
    ),
    coverage,
    warnings,
    blockingReasons,
  };
}

export function createSeasonSnapshot(
  params: CreateSeasonSnapshotParams,
  persistence: PersistenceService = createPersistenceService(),
): CreateSeasonSnapshotResult {
  const source = normalizeSource(params.source);
  if (source === "prisma") {
    return {
      ok: false,
      readOnly: true,
      source,
      dryRun: true,
      canCreate: false,
      seasonCompleted: false,
      duplicateDetected: false,
      sourceStatus: "missing_source",
      saveId: params.saveId,
      seasonId: params.seasonId ?? "season-1",
      snapshot: {
        snapshotId: buildSnapshotId(params.seasonId ?? "season-1"),
        seasonId: params.seasonId ?? "season-1",
        seasonName: params.seasonId ?? "season-1",
        createdAt: new Date().toISOString(),
        archivedAt: new Date().toISOString(),
        source: "local",
        status: "dry_run",
        sourceStatus: "missing_source",
        finalStandings: [],
        teamSnapshots: [],
        matchdayResults: [],
        disciplineResults: [],
        playerDisciplinePerformances: [],
        disciplineHighlights: [],
        playerPerformances: [],
        transferSnapshots: [],
        warnings: [],
      },
      existingSnapshot: null,
      allTimeTable: [],
      coverage: {
        totalMatchdays: 0,
        resultAppliedMatchdays: 0,
        standingsAppliedMatchdays: 0,
        cashAppliedMatchdays: 0,
        completedMatchdayIds: [],
        missingResultMatchdayIds: [],
        missingStandingsMatchdayIds: [],
        missingCashMatchdayIds: [],
      },
      warnings: [],
      blockingReasons: ["Prisma/Supabase mode is read-only. Season snapshots are only available on the local SQLite save."],
      applied: false,
    };
  }

  const dryRun = params.execute ? false : params.dryRun ?? true;
  const save = resolveLocalSave(persistence, params.saveId);
  const preview = buildSeasonSnapshotDryRun(save.gameState, {
    saveId: save.saveId,
    seasonId: params.seasonId ?? save.gameState.season.id,
  });
  const blockingReasons = [...preview.blockingReasons];
  const forceCreate = params.forceCreate === true;
  const replaceExisting = params.replaceExisting === true;

  if (preview.duplicateDetected && replaceExisting) {
    const duplicateIndex = blockingReasons.indexOf("duplicate_season_snapshot");
    if (duplicateIndex >= 0) {
      blockingReasons.splice(duplicateIndex, 1);
    }
  }
  if (!preview.seasonCompleted && forceCreate) {
    const seasonIncompleteIndex = blockingReasons.indexOf("season_not_completed_for_snapshot");
    if (seasonIncompleteIndex >= 0) {
      blockingReasons.splice(seasonIncompleteIndex, 1);
    }
  }

  if (dryRun) {
    return {
      ...preview,
      ok: blockingReasons.length === 0,
      canCreate: blockingReasons.length === 0,
      blockingReasons,
      applied: false,
    };
  }

  if (params.confirm !== SEASON_SNAPSHOT_CONFIRM_TOKEN) {
    return {
      ...preview,
      ok: false,
      canCreate: false,
      blockingReasons: ["Missing explicit confirm token for season snapshot execute."],
      applied: false,
      readOnly: true,
      dryRun: true,
    };
  }

  if (blockingReasons.length > 0) {
    return {
      ...preview,
      ok: false,
      canCreate: false,
      blockingReasons,
      applied: false,
    };
  }

  // Audit R2/Q4: Beim Ersetzen (replaceExisting) eines bereits ABGESCHLOSSENEN Snapshots die eingefrorenen
  // Saison-Ende-Cash-Werte (cashEnd/cashTotal je Team) des Original-Snapshots bewahren. preview.snapshot
  // berechnet cashEnd/cashTotal aus dem AKTUELLEN gameState; ist die Saison bereits abgeschlossen und der
  // Cash inzwischen weitergezogen (Folgesaison-Transfers, Sponsor/Facility-Buchungen), würde ein Replace
  // die historisch korrekte Saison-Ende-Ökonomie mit gedrifteten Werten überschreiben. Alle übrigen Felder
  // (Roster/MW/Transfers/Punkte) dürfen aktualisiert werden — nur die eingefrorene Kasse bleibt erhalten.
  let snapshotToPersist: SeasonSnapshotRecord = {
    ...preview.snapshot,
    status: preview.seasonCompleted ? "completed" : "partial",
  };
  // Karriere-Archiv: beim Ersetzen nie verlieren, was nur am Saisonende zu wissen war (die Auslandswelt zieht weiter).
  if (replaceExisting && preview.existingSnapshot?.karriereArchiv) {
    snapshotToPersist = { ...snapshotToPersist, karriereArchiv: uebernimmKarriereArchiv(preview.existingSnapshot.karriereArchiv, snapshotToPersist.karriereArchiv) };
  }
  // Dasselbe für Bilanz und Attribute: die Saison-Einzelzeilen sind nach dem Saisonwechsel weg, die Attribute weitergerechnet.
  if (replaceExisting && preview.existingSnapshot) {
    const { attributStaende, teamDisziplinBilanz } = preview.existingSnapshot;
    snapshotToPersist = {
      ...snapshotToPersist,
      ...(attributStaende ? { attributStaende } : {}),
      ...(teamDisziplinBilanz && !snapshotToPersist.teamDisziplinBilanz ? { teamDisziplinBilanz } : {}),
    };
  }
  if (replaceExisting && preview.existingSnapshot?.status === "completed") {
    const frozenCashByTeamId = new Map(
      (preview.existingSnapshot.finalStandings ?? []).map(
        (row) =>
          [
            row.teamId,
            // `cashCarryOver` gehoert in denselben Schutz: es ist der Ankerpunkt des Cash-Abgleichs
            // (siehe `patchSeasonSnapshotCashCarryOver`) und wird aus dem aktuellen `gameState` gar
            // nicht neu gebildet — ein Replace wuerde ihn sonst ersatzlos loeschen.
            { cashEnd: row.cashEnd, cashTotal: row.cashTotal, cashCarryOver: row.cashCarryOver },
          ] as const,
      ),
    );
    const patchedTeams = (snapshotToPersist.finalStandings ?? []).map((row) => {
      const frozen = frozenCashByTeamId.get(row.teamId);
      return frozen
        ? { ...row, cashEnd: frozen.cashEnd, cashTotal: frozen.cashTotal, cashCarryOver: frozen.cashCarryOver }
        : row;
    });
    snapshotToPersist = {
      ...snapshotToPersist,
      finalStandings: patchedTeams,
      teamSnapshots: patchedTeams,
    };
  }

  const nextSnapshots = upsertSeasonSnapshotRecord(save.gameState.seasonState.seasonSnapshots, snapshotToPersist);

  persistGameStateWithMaterializedDerivations(persistence, save.saveId, {
    ...save.gameState,
    seasonState: {
      ...save.gameState.seasonState,
      seasonSnapshots: nextSnapshots,
    },
  });

  const refreshed = resolveLocalSave(persistence, save.saveId);
  const latest = (refreshed.gameState.seasonState.seasonSnapshots ?? []).find(
    (entry) => entry.seasonId === preview.seasonId,
  ) ?? preview.snapshot;

  return {
    ...preview,
    ok: true,
    canCreate: true,
    blockingReasons: [],
    applied: true,
    existingSnapshot: latest,
    allTimeTable: buildAllTimeTableFromSnapshots(refreshed.gameState.seasonState.seasonSnapshots, refreshed.gameState.teams),
    snapshot: latest,
  };
}

/**
 * FRIERT DEN SAISONEND-MARKTWERT EIN — nach dem Trainings-Apply, vor dem Transferfenster.
 *
 * GEMELDET VON CHRIS: „dort soll JEDE Season einmal der Cash und MW festgeschrieben werden am Ende
 * der Saison, damit man die Seasons über mehrere Jahre miteinander vergleichen kann." Und die
 * Präzisierung dazu: „MW Werte können gerne NACH Apply von Training und MW-Neuberechnung übernommen
 * werden, weil Training soll übernommen werden bevor Spieler verkauft werden."
 *
 * WARUM DAS EIN EIGENER SCHRITT SEIN MUSS. Der Snapshot entsteht am Saisonende in dieser Reihenfolge:
 *
 *     … → snapshot → transition → player_development → transfer_sell_phase → transfer_buy_phase
 *
 * `createSeasonSnapshot` liegt VOR `player_development`. Der dort geschriebene `marketValueEnd` ist
 * also der Stand VOR der Entwicklung. Und `patchCompletedSeasonSnapshotAfterPreseasonBuy`
 * überschreibt ihn danach nochmals mit dem Eintrittsstand der NÄCHSTEN Saison. In der Historie stand
 * damit nie der Wert, mit dem das Team seine Saison beendet hat — Saisons liessen sich nicht
 * vergleichen.
 *
 * Dieser Schritt läuft genau einmal, direkt nachdem die Entwicklung gerechnet hat, und schreibt
 * `marketValueSeasonEnd`. Das Feld wird von keinem späteren Patch mehr angefasst. Cash bleibt
 * unberührt: `cashEnd` steht bereits korrekt im Snapshot und ist der echte Kontostand.
 */
export function patchSeasonSnapshotMarketValueAfterProgression(
  gameState: GameState,
  seasonId: string,
): { gameState: GameState; patched: boolean } {
  const vorhandeneSnapshots = gameState.seasonState.seasonSnapshots ?? [];
  const vorhandenerIndex = vorhandeneSnapshots.findIndex((entry) => entry.seasonId === seasonId);

  /**
   * WENN ES NOCH KEINEN SNAPSHOT GIBT, WIRD ER HIER ANGELEGT.
   *
   * Vorher gab die Funktion an dieser Stelle einfach `patched: false` zurueck.
   * Das war die eigentliche Ursache des gemeldeten Fehlers: Der Snapshot entsteht
   * nur im Cockpit-Pfad (`runLocalSeasonCompletion`) vor der Kette. Wer ueber das
   * Saisonende-Panel spielt, hat an dieser Stelle noch gar keinen — der Freeze
   * lief ins Leere, und erst der Notbehelf beim `next_season_setup` baute einen,
   * da lagen die Verkaeufe aber schon dahinter.
   *
   * Anlegen statt aufgeben: Zu diesem Zeitpunkt sind Sponsoren gebucht, die
   * Entwicklung gerechnet und das Transferfenster noch zu — genau der Stand, den
   * die Historie zeigen soll.
   */
  let snapshots = vorhandeneSnapshots;
  if (vorhandenerIndex < 0) {
    try {
      snapshots = upsertSeasonSnapshotRecord(vorhandeneSnapshots, buildSeasonSnapshot(gameState, seasonId));
    } catch {
      // `buildSeasonSnapshotRecord` verlangt einen vollstaendigen Saison-Stand und
      // wirft, wenn er ihn nicht vorfindet. Der Freeze laeuft aber MITTEN in der
      // Uebergangskette — ein Absturz hier wuerde den Saisonwechsel abbrechen.
      // Deshalb: still auf das alte Verhalten zurueckfallen (nichts eingefroren,
      // `patched: false`), statt die Kette zu sprengen. Der Notbehelf beim
      // `next_season_setup` baut dann einen Datensatz und markiert ihn ehrlich als
      // `post_sell_fallback`.
      return { gameState, patched: false };
    }
  }
  const index = vorhandenerIndex < 0 ? snapshots.findIndex((entry) => entry.seasonId === seasonId) : vorhandenerIndex;
  if (index < 0) {
    return { gameState, patched: false };
  }

  const snapshot = snapshots[index]!;
  const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
  const marketValueByTeamId = new Map<string, number>();
  const salaryByTeamId = new Map<string, number>();
  const rosterCountByTeamId = new Map<string, number>();
  for (const entry of gameState.rosters) {
    const value = getRosterMarketValue(gameState, entry.playerId, entry.currentValue, entry.purchasePrice, playerById) ?? 0;
    marketValueByTeamId.set(entry.teamId, (marketValueByTeamId.get(entry.teamId) ?? 0) + value);
    salaryByTeamId.set(entry.teamId, (salaryByTeamId.get(entry.teamId) ?? 0) + (entry.salary ?? 0));
    rosterCountByTeamId.set(entry.teamId, (rosterCountByTeamId.get(entry.teamId) ?? 0) + 1);
  }
  const cashByTeamId = new Map(gameState.teams.map((team) => [team.teamId, team.cash ?? 0] as const));
  const frozenAt = new Date().toISOString();

  const patchTeams = (records: SeasonSnapshotTeamRecord[]) =>
    records.map((record) => ({
      ...record,
      // Einmalig: ein bereits eingefrorener Wert bleibt stehen, damit ein zweiter Durchlauf
      // (z. B. nach einem Reload) die Historie nicht nachträglich verschiebt.
      marketValueSeasonEnd:
        record.marketValueSeasonEnd ?? roundValue(marketValueByTeamId.get(record.teamId) ?? 0, 2),
      // Dieselbe Momentaufnahme für die übrigen Größen. Ohne sie stünden in der
      // Historie drei Spalten mit drei Zeitpunkten nebeneinander: Cash nach den
      // Verkäufen, Gehalt und Marktwert nach den Käufen der FOLGE-Saison.
      cashSeasonEnd: record.cashSeasonEnd ?? roundValue(cashByTeamId.get(record.teamId) ?? 0, 2),
      salarySeasonEnd: record.salarySeasonEnd ?? roundValue(salaryByTeamId.get(record.teamId) ?? 0, 2),
      rosterSeasonEnd: record.rosterSeasonEnd ?? (rosterCountByTeamId.get(record.teamId) ?? 0),
      seasonEndFrozenAt: record.seasonEndFrozenAt ?? frozenAt,
    }));

  // Attribute am Saisonende: einmalig, derselbe Zeitpunkt wie der Marktwert (nach der Entwicklung, vor Karriereende und Wiedergeburt).
  const attributStaende = (() => {
    if (snapshot.attributStaende) return snapshot.attributStaende;
    try {
      return baueAttributStaende(gameState, snapshot);
    } catch {
      return undefined;
    }
  })();

  const patched: SeasonSnapshotRecord = {
    ...snapshot,
    ...(attributStaende ? { attributStaende } : {}),
    finalStandings: patchTeams(resolveSeasonSnapshotTeamRecords(snapshot)),
    teamSnapshots: patchTeams(resolveSeasonSnapshotTeamRecords(snapshot)),
  };
  const nextSnapshots = [...snapshots];
  nextSnapshots[index] = patched;

  return {
    gameState: { ...gameState, seasonState: { ...gameState.seasonState, seasonSnapshots: nextSnapshots } },
    patched: true,
  };
}

/**
 * FRIERT DEN KONTOSTAND AN DER SAISONGRENZE EIN — das Geld, das ein Team wirklich mitnimmt.
 *
 * WARUM DAS NICHT `cashEnd` IST. `cashEnd` steht, wo Chris es haben will: nach der kompletten
 * Saisonabrechnung (Sponsoren, Gehaelter, Gebaeude, Apron, Kredite, Vorstandsziele) und VOR der
 * Oeffnung des Transfermarkts. Danach passiert aber noch etwas, das auf die ALTE Saison gebucht
 * wird: die Vertragsalterung im `next_season_setup` laesst auslaufende Vertraege auslaufen und
 * schreibt den Abloesewert als `contract_exit` mit der ALTEN `seasonId` in die Transferhistorie —
 * das Geld landet erst hier auf dem Konto.
 *
 * Am Live-Abbild `new-game-1785823388048-1hf25q` waren das 54 Abgaenge ueber zusammen 1085,24 C,
 * gebucht 0,7 s nach dem Schnappschuss. Der Abgleich (`getSnapshotCashByTeam`) verankerte Saison 2
 * auf `cashEnd` und meldete deshalb bei 19 von 32 Teams ein `cash_reconciliation_delta_hard` von
 * bis zu 112,9 C — kein Cash-Leck, sondern ein falscher Ankerpunkt.
 *
 * Deshalb dieser Schnitt: genau an der Grenze, an der jede Buchung der alten Saison durch ist und
 * noch keine der neuen stattgefunden hat. Write-once je Team (ein zweiter Durchlauf, etwa nach
 * einem Reload, darf die Historie nicht verschieben) und still, wenn es keinen Schnappschuss gibt —
 * ein fehlender Datensatz darf den Saisonwechsel nicht sprengen.
 */
export function patchSeasonSnapshotCashCarryOver(
  gameState: GameState,
  seasonId: string,
): { gameState: GameState; patched: boolean } {
  const snapshots = gameState.seasonState.seasonSnapshots ?? [];
  const index = snapshots.findIndex((entry) => entry.seasonId === seasonId);
  if (index < 0) {
    return { gameState, patched: false };
  }

  const snapshot = snapshots[index]!;
  const cashByTeamId = new Map(gameState.teams.map((team) => [team.teamId, team.cash ?? 0] as const));
  const patchTeams = (records: SeasonSnapshotTeamRecord[]) =>
    records.map((record) => ({
      ...record,
      cashCarryOver: record.cashCarryOver ?? roundValue(cashByTeamId.get(record.teamId) ?? 0, 2),
    }));

  const patched: SeasonSnapshotRecord = {
    ...snapshot,
    finalStandings: patchTeams(resolveSeasonSnapshotTeamRecords(snapshot)),
    teamSnapshots: patchTeams(resolveSeasonSnapshotTeamRecords(snapshot)),
  };
  const nextSnapshots = [...snapshots];
  nextSnapshots[index] = patched;

  return {
    gameState: { ...gameState, seasonState: { ...gameState.seasonState, seasonSnapshots: nextSnapshots } },
    patched: true,
  };
}
