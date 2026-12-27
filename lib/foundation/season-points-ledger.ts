import { gemerkt, merkerAktiv } from "@/lib/foundation/rechen-merker";
import type {
  DisciplineCategory,
  DisciplineResultRecord,
  GameState,
  MatchdayResultRecord,
  PlayerDisciplinePerformanceRecord,
} from "@/lib/data/olyDataTypes";
import { istDuellWertung, ppAusSpielerScore, resolveSpielerPpReferenz } from "@/lib/resolve/battle-mode-pps-duell";
import { ppAusKurveSkaliert } from "@/lib/resolve/pp-skala";
import { ppSkalaVersionFuerZeile } from "@/lib/resolve/wertungs-skalen";
import { resolveAwardedPlayerPoints } from "@/lib/foundation/player-points-total";
import { isFiniteNumber, roundValue } from "@/lib/foundation/foundation-number-utils";
import { distributeRankPointsToPlayers, resolveDisciplinePlayerCount } from "@/lib/resolve/rank-to-points";

type LedgerPointSource =
  | "rank_to_points_final_score_share"
  | "rank_to_points_base_share_fallback"
  | "rank_to_points_score_share_fallback"
  | "final_player_score"
  | "score_contribution"
  | "share_times_team_total"
  | "final_player_score_without_team_total"
  | "score_contribution_without_team_total"
  // PP-BUDGET, REIN LEISTUNGSBASIERT (Teil A, Chris 19.10.): Spieler-PP einer Duell-Zeile
  // (`resolutionSource` `"arena"`/`"pps_duell"`) folgen NICHT mehr dem 2/1/0-Team-Budget, sondern
  // `ppAusSpielerScore()` -- s. Kommentar an `derivePlayerPointsForDuellGroup()` unten.
  | "battle_mode_arena_boxscore_impact"
  | "battle_mode_pps_duell_player_score"
  // MINI-DM-POD-RESOLVE (19.10.): dieselbe Kurve, nur an `resolutionSource: "mini_dm_pod"`-Zeilen --
  // eigener Name, damit ein Log/Report Mini-DM-Pod-Zeilen von normalen PPS-Duellen unterscheiden kann.
  | "battle_mode_mini_dm_pod_player_score"
  // MINI-DM-FFA (PR 4, Opus-Plan 21.10.): `resolutionSource: "mini_dm_pod"` MIT
  // `miniDmPod.quelle === "ffa"` vertraut -- wie `"arena"` -- dem bereits persistierten
  // `performance.scoreContribution` (s. Kommentar an `derivePlayerPointsForDuellGroup()` unten),
  // statt ihn aus `finalPlayerScore` neu zu rechnen. Eigener Name fuer Logs/Reports, analog
  // `battle_mode_mini_dm_pod_player_score` oben.
  | "battle_mode_mini_dm_ffa_player_score"
  // BAHN-POD (02.11.): `miniDmPod.quelle === "bahn"` -- Boxscore-PP des echten Vier-Team-Rennens.
  | "battle_mode_bahn_pod_player_score";

export type SeasonPlayerPointLedgerEntry = {
  performanceId: string;
  matchdayResultId: string;
  matchdayId: string | null;
  seasonId: string;
  teamId: string;
  playerId: string;
  disciplineId: string;
  disciplineSide: "d1" | "d2";
  basePoints: number;
  mutatorPpsBonus: number;
  points: number;
  pointSource: LedgerPointSource;
  baseValue: number;
  finalPlayerScore: number;
  rawScoreContribution: number;
  rankInTeam: number;
  rankInDiscipline: number;
  isTop10: boolean;
  isMvpCandidate: boolean;
  warnings: string[];
};

export type SeasonTeamPointsSummary = {
  teamId: string;
  totalPoints: number;
  mutatorPpsBonus: number;
  pointsByArea: Record<DisciplineCategory, number>;
  pointsByDiscipline: Record<string, number>;
  playerDerivedTotal: number;
  reconciliationStatus: "reconciled" | "reconciliation_failed" | "missing_player_points";
  warnings: string[];
};

export type SeasonPlayerPointsSummary = {
  playerId: string;
  totalPoints: number;
  appearances: number;
  pointsByArea: Record<DisciplineCategory, number>;
  pointsByDiscipline: Record<string, number>;
  pointsByTeamId: Record<string, number>;
  warnings: string[];
};

/**
 * Der Tabellen-Beitrag EINER Gruppe (Team + Disziplin + Seite an einem Spieltag) -- fuer eine
 * Duell-Zeile `teamResult.teamPoints` (2/1/0), fuer eine Manager-Mode-Zeile Σ Spieler-`points`
 * dieser Gruppe (bit-identisch zur bisherigen Summe). GENAU DIESELBE Groesse, die auch in
 * `teamSummary.totalPoints` einfliesst -- hier zusaetzlich mit `matchdayId` markiert, damit
 * `season-matchday-points.ts` (Spieltagsrang/"Tagespunkte") dieselbe Waehrung verwendet wie die
 * Saisontabelle, statt (seit dem PP-Budget, Teil A, 19.10.) ueber `pointEntries` die jetzt
 * leistungsbasierten Spieler-PP direkt zu summieren -- das wuerde fuer Battle-Saves denselben
 * Fehlerklasse reproduzieren, die diese Datei fuer den Mutator-Bonus schon einmal behoben hat
 * ("Platz 1 im Spieltag, aber nur 2. in der Saison").
 */
export type SeasonTableGroupContribution = {
  matchdayId: string | null;
  teamId: string;
  disciplineId: string;
  points: number;
};

export type SeasonPointsLedger = {
  hasResultSource: boolean;
  pointEntries: SeasonPlayerPointLedgerEntry[];
  pointEntriesByPerformanceId: Map<string, SeasonPlayerPointLedgerEntry>;
  teamSummariesByTeamId: Map<string, SeasonTeamPointsSummary>;
  playerSummariesByPlayerId: Map<string, SeasonPlayerPointsSummary>;
  tableGroupContributions: SeasonTableGroupContribution[];
  warnings: string[];
};

function isWithinTolerance(left: number, right: number, tolerance = 0.2) {
  return Math.abs(left - right) <= tolerance;
}

function toDisciplineResultKey(result: Pick<DisciplineResultRecord, "matchdayResultId" | "teamId" | "disciplineId" | "disciplineSide">) {
  return `${result.matchdayResultId}::${result.teamId}::${result.disciplineId}::${result.disciplineSide}`;
}

function toPerformanceGroupKey(
  performance: Pick<PlayerDisciplinePerformanceRecord, "matchdayResultId" | "teamId" | "disciplineId" | "disciplineSide">,
) {
  return `${performance.matchdayResultId}::${performance.teamId}::${performance.disciplineId}::${performance.disciplineSide}`;
}

function choosePointSource(
  performances: PlayerDisciplinePerformanceRecord[],
  teamTotal: number | null,
) {
  const summedFinalPlayerScore = roundValue(
    performances.reduce((sum, performance) => sum + (isFiniteNumber(performance.finalPlayerScore) ? performance.finalPlayerScore : 0), 0),
    4,
  );
  const summedScoreContribution = roundValue(
    performances.reduce((sum, performance) => sum + (isFiniteNumber(performance.scoreContribution) ? performance.scoreContribution : 0), 0),
    4,
  );
  const scoreContributionLooksLikeShare =
    teamTotal != null &&
    performances.length > 0 &&
    performances.every(
      (performance) =>
        isFiniteNumber(performance.scoreContribution) &&
        performance.scoreContribution >= 0 &&
        performance.scoreContribution <= 1.0001,
    ) &&
    isWithinTolerance(summedScoreContribution, 1, 0.05);

  if (teamTotal != null && isWithinTolerance(summedFinalPlayerScore, teamTotal)) {
    return "final_player_score" as const;
  }

  if (teamTotal != null && isWithinTolerance(summedScoreContribution, teamTotal)) {
    return "score_contribution" as const;
  }

  if (scoreContributionLooksLikeShare) {
    return "share_times_team_total" as const;
  }

  if (
    teamTotal == null &&
    performances.some(
      (performance) =>
        isFiniteNumber(performance.scoreContribution) &&
        (performance.scoreContribution > 1.0001 || performance.scoreContribution < 0),
    )
  ) {
    return "score_contribution_without_team_total" as const;
  }

  if (teamTotal == null && summedScoreContribution > 1.05) {
    return "score_contribution_without_team_total" as const;
  }

  if (teamTotal == null && performances.some((performance) => isFiniteNumber(performance.finalPlayerScore))) {
    return "final_player_score_without_team_total" as const;
  }

  return "score_contribution_without_team_total" as const;
}

function derivePointsFromPerformance(
  performance: PlayerDisciplinePerformanceRecord,
  pointSource: LedgerPointSource,
  teamTotal: number | null,
) {
  switch (pointSource) {
    case "final_player_score":
    case "final_player_score_without_team_total":
      return roundValue(performance.finalPlayerScore, 4);
    case "score_contribution":
    case "score_contribution_without_team_total":
      return roundValue(performance.scoreContribution, 4);
    case "share_times_team_total":
      return roundValue((teamTotal ?? 0) * performance.scoreContribution, 4);
  }
}

function deriveRankPointsFromPerformances(
  gameState: GameState,
  matchdayId: string | null,
  performances: PlayerDisciplinePerformanceRecord[],
  teamResult: DisciplineResultRecord | null,
) {
  const reference = performances[0];
  if (!reference || !teamResult) {
    return null;
  }

  const playerCount = resolveDisciplinePlayerCount(gameState, {
    matchdayId,
    disciplineId: reference.disciplineId,
    disciplineSide: reference.disciplineSide,
  });
  const distributed = distributeRankPointsToPlayers({
    playerCount,
    rank: teamResult.rank,
    entries: performances,
    // PP-BUDGET (Teil A, 19.10.): dieser Pfad ist jetzt NUR noch fuer Manager-Mode-Zeilen
    // (`resolutionSource: "pps"`) in Benutzung -- `buildSeasonPointsLedger()` ruft ihn fuer jede
    // Duell-Zeile (`istDuellWertung(teamResult)`) gar nicht mehr auf, s.
    // `derivePlayerPointsForDuellGroup()`. `teamPointsOverride` bleibt deshalb immer `null`
    // (bis 19.10.: `istDuellWertung(teamResult) ? teamResult.teamPoints : null`, der 2/1/0-Anteil,
    // den `ppAusSpielerScore()` ersetzt hat).
    teamPointsOverride: null,
  });

  if (distributed.teamPoints == null) {
    return null;
  }

  return distributed;
}

/**
 * PP-BUDGET, REIN LEISTUNGSBASIERT (Teil A, Chris 19.10., "bei PP waere ich bei Fable, die PPs
 * haengen vom Impact Rating der Spieler ab! Ein guter Spieler im schlechten Verlierer-Team kann
 * also trotzdem viele Punkte sammeln!"). ERSETZT `deriveRankPointsFromPerformances()` fuer
 * Duell-Zeilen (`istDuellWertung(teamResult)`) -- der Rang-/Team-Budget-Pfad bleibt dafuer komplett
 * unberuehrt (Manager-Mode, `resolutionSource: "pps"`, bit-identisch).
 *
 * ARENA ("arena"): der persistierte `performance.scoreContribution` -- seit der Engine-Aenderung
 * derselbe Wert, den die Live-Buehne zeigt (`ppsAusArenaImpact()`-Boxscore-Wert, falls vorhanden,
 * sonst der bisherige PPS-Rang-Nachschlag) -- wird VERTRAUT, nicht neu gerechnet. "Gezeigt == gebucht".
 *
 * PPS-DUELL ("pps_duell"): deterministisch aus dem persistierten `performance.finalPlayerScore` +
 * der gezogenen Referenz NEU gerechnet, nicht aus dem persistierten Wert gelesen -- das heilt
 * bestehende Battle-Saves (die noch den alten 2/1/0-Anteil persistiert haben) beim blossen Lesen,
 * ohne Migration.
 *
 * MINI-DM-FFA ("mini_dm_pod" MIT `miniDmPod.quelle === "ffa"`, PR 4, Opus-Plan 21.10.): wie
 * "arena" -- vertraut dem persistierten `performance.scoreContribution` (der dort landet, weil
 * `arenaIndividualBoxscorePpsByDisciplineId.set("mini-dm", ...)` denselben `pointsAwarded`-Pfad wie
 * ein Arena-Boxscore durchlaeuft, s. Kommentar an `ppAusMiniDmFfaBeitrag()`,
 * mini-dm-pod-resolve.ts), statt ihn aus `finalPlayerScore` neu zu rechnen. FEHLT `quelle` (JEDE
 * heutige Mini-DM-Pod-Zeile, PR 4 hat keinen produktiven FFA-Aufrufer) gilt UNVERAENDERT der
 * PPS-basierte Zweig unten -- byte-identisch zum Stand vor diesem PR.
 */
function derivePlayerPointsForDuellGroup(
  gameState: GameState,
  matchdayId: string | null,
  performances: PlayerDisciplinePerformanceRecord[],
  teamResult: DisciplineResultRecord,
): { pointSource: LedgerPointSource; pointsByPerformanceId: Map<string, number> } | null {
  if (!istDuellWertung(teamResult)) {
    return null;
  }

  const istMiniDmFfa = teamResult.resolutionSource === "mini_dm_pod" && teamResult.miniDmPod?.quelle === "ffa";
  // BAHN-POD (02.11.): `quelle: "bahn"` (echtes Vier-Team-Rennen, Takeshi's Castle/Staffel) wie
  // Mini-DM-FFA -- der persistierte Boxscore-PP-Wert wird vertraut, nicht neu gerechnet.
  const istBahnPod = teamResult.resolutionSource === "mini_dm_pod" && teamResult.miniDmPod?.quelle === "bahn";
  if (teamResult.resolutionSource === "arena" || istMiniDmFfa || istBahnPod) {
    const pointsByPerformanceId = new Map(
      performances.map((performance) => [performance.id, roundValue(performance.scoreContribution ?? 0, 4)] as const),
    );
    return {
      pointSource: istMiniDmFfa
        ? "battle_mode_mini_dm_ffa_player_score"
        : istBahnPod
        ? "battle_mode_bahn_pod_player_score"
        : "battle_mode_arena_boxscore_impact",
      pointsByPerformanceId,
    };
  }

  const reference = performances[0];
  if (!reference) {
    return null;
  }
  const playerCount = resolveDisciplinePlayerCount(gameState, {
    matchdayId,
    disciplineId: reference.disciplineId,
    disciplineSide: reference.disciplineSide,
  });
  const referenz = resolveSpielerPpReferenz(reference.disciplineId, playerCount);
  // PP-SKALA C2 (docs/design/pp-skala-18-11.md): dieselbe Rechnung wie in der Engine, mit DEMSELBEN
  // Saison-Stempel (`seasonState.wertungsSkalen`), sonst gilt "gezeigt != gebucht". Arena-/Pod-Zeilen
  // oben vertrauen dem persistierten Wert, der schon skaliert geschrieben wurde -- dort wird hier NICHT
  // ein zweites Mal skaliert. Weil der Stempel nur zum Saisonwechsel wechselt, rechnet dieser Zweig eine
  // laufende Saison nie rueckwirkend um.
  // Je ZEILE (nicht je Saison): nach einer Umstellung mitten in der Saison bleiben frueher gebuchte
  // Zeilen alt (`ppSkalaVersionFuerZeile`, lib/resolve/wertungs-skalen.ts).
  const zeilenVersion = ppSkalaVersionFuerZeile(gameState, teamResult);
  const ppSkala = zeilenVersion === "roh" ? "roh" : zeilenVersion === "c2" ? "an" : "aus";
  const pointsByPerformanceId = new Map(
    performances.map(
      (performance) =>
        [
          performance.id,
          ppSkala !== "aus"
            ? ppAusKurveSkaliert({ disciplineId: reference.disciplineId, wert: performance.finalPlayerScore, referenz, modus: ppSkala, playerCount })
            : ppAusSpielerScore(performance.finalPlayerScore, referenz),
        ] as const,
    ),
  );
  // MINI-DM-POD-RESOLVE (19.10.): dieselbe leistungsbasierte Kurve wie `"pps_duell"` -- Chris'
  // "Impact Rating"-Philosophie (Teil A oben) gilt unveraendert, unabhaengig vom Pod-Platz des
  // eigenen Teams. Nur der Name der Quelle unterscheidet sich, fuer Logs/Reports.
  const pointSource: LedgerPointSource =
    teamResult.resolutionSource === "mini_dm_pod" ? "battle_mode_mini_dm_pod_player_score" : "battle_mode_pps_duell_player_score";
  return { pointSource, pointsByPerformanceId };
}

function buildSeasonResultLookup(
  gameState: GameState,
  seasonId: string,
) {
  const seasonMatchdayResults = (gameState.seasonState.matchdayResults ?? []).filter(
    (result) => result.seasonId === seasonId && result.status === "preview_applied",
  );
  const matchdayResultById = new Map<string, MatchdayResultRecord>(
    seasonMatchdayResults.map((result) => [result.id, result] as const),
  );
  const seasonResultIds = new Set(matchdayResultById.keys());

  return {
    seasonMatchdayResults,
    matchdayResultById,
    seasonResultIds,
  };
}

export function buildSeasonPointsLedger(
  gameState: GameState,
  seasonId: string = gameState.season.id,
): SeasonPointsLedger {
  return gemerkt(`punktetabelle:${seasonId}`, gameState, () => ausDenQuellen(gameState, seasonId));
}

/**
 * Buchungen im selben Block ändern Kader und Kassen, nicht die Ergebnisse: solange alles, was die Punktetabelle liest, dasselbe Objekt ist,
 * gilt sie auch für den neuen Stand. Wer in `rechneSeasonPointsLedger` etwas Neues liest, muss es hier nachtragen.
 */
function ausDenQuellen(gameState: GameState, seasonId: string): SeasonPointsLedger {
  if (!merkerAktiv()) return rechneSeasonPointsLedger(gameState, seasonId);
  const s = gameState.seasonState;
  const quellen = [s.matchdayResults, s.disciplineResults, s.playerDisciplinePerformances, s.disciplineSchedule, s.wertungsSkalen, s.seasonId, gameState.disciplines, gameState.teams.map((team) => team.teamId).join()];
  const fach = gemerkt(`punktetabelle-quellen:${seasonId}`, s.playerDisciplinePerformances ?? s, () => ({ quellen: [] as unknown[], tabelle: null as SeasonPointsLedger | null }));
  if (!fach.tabelle || quellen.some((quelle, i) => quelle !== fach.quellen[i])) {
    fach.quellen = quellen;
    fach.tabelle = rechneSeasonPointsLedger(gameState, seasonId);
  }
  return fach.tabelle;
}

function rechneSeasonPointsLedger(gameState: GameState, seasonId: string): SeasonPointsLedger {
  const { seasonMatchdayResults, matchdayResultById, seasonResultIds } = buildSeasonResultLookup(gameState, seasonId);
  const disciplineCategoryById = new Map(
    gameState.disciplines.map((discipline) => [discipline.id, discipline.category] as const),
  );
  const disciplineIds = gameState.disciplines.map((discipline) => discipline.id);
  const warnings: string[] = [];

  const seasonDisciplineResults = (gameState.seasonState.disciplineResults ?? []).filter((result) =>
    seasonResultIds.has(result.matchdayResultId),
  );

  /**
   * EIN SPIELTAG OHNE DISZIPLIN-ERGEBNISSE WIRD NICHT GEBUCHT.
   *
   * Ohne diese Grenze rechnet der Ledger im Browser plausible falsche Zahlen. Der kompakte
   * Payload beschneidet `disciplineResults` auf den aktiven Spieltag (zu Recht, sie sind die
   * schwere Fracht), waehrend `playerDisciplinePerformances` und — seit dem Saisonziel-Fix —
   * auch `matchdayResults` vollstaendig mitfahren. Die Leistungszeilen kamen damit alle durch,
   * ihr Disziplin-Ergebnis fehlte aber: `teamTotal` blieb null, und die Punkte fielen auf eine
   * Ersatzquelle zurueck — den ROHBEITRAG statt der gewerteten Punkte. Nachgemessen am
   * Testfall: 33,3 PP, wo der volle Save 4,9 sagt.
   *
   * Ein sichtbar leeres Feld ist reparierbar, eine falsche Zahl wird geglaubt
   * (docs/TRAINING_PERFORMANCE_ANTEIL_BEFUND.md). Ein Spieltag, zu dem kein einziges
   * Disziplin-Ergebnis vorliegt, ist nicht gewertet — fuer den gibt es keine Punkte zu buchen,
   * weder hier noch anderswo. Auf dem vollen Save aendert die Regel nichts: dort traegt jeder
   * gewertete Spieltag seine Disziplin-Ergebnisse.
   */
  const resultIdsWithDisciplineCoverage = new Set(
    seasonDisciplineResults.map((result) => result.matchdayResultId),
  );
  const uncoveredResultIds = [...seasonResultIds].filter((id) => !resultIdsWithDisciplineCoverage.has(id));
  if (uncoveredResultIds.length > 0) {
    warnings.push(`skipped_matchdays_without_discipline_results:${uncoveredResultIds.length}`);
  }

  const seasonPlayerPerformances = (gameState.seasonState.playerDisciplinePerformances ?? []).filter((performance) =>
    resultIdsWithDisciplineCoverage.has(performance.matchdayResultId),
  );

  const disciplineResultByKey = new Map(
    seasonDisciplineResults.map((result) => [toDisciplineResultKey(result), result] as const),
  );
  const groupedPerformances = new Map<string, PlayerDisciplinePerformanceRecord[]>();

  for (const performance of seasonPlayerPerformances) {
    const key = toPerformanceGroupKey(performance);
    const currentGroup = groupedPerformances.get(key) ?? [];
    currentGroup.push(performance);
    groupedPerformances.set(key, currentGroup);
  }

  const pointEntries: SeasonPlayerPointLedgerEntry[] = [];
  // PP-BUDGET, REIN LEISTUNGSBASIERT (Teil A): `teamSummary.totalPoints` einer Duell-Zeile darf NICHT
  // mehr Σ Spieler-PP sein (die folgen jetzt `ppAusSpielerScore()`, nicht dem Team-Budget) -- es
  // bleibt stattdessen Σ `teamResult.teamPoints` (2/1/0), GENAU EINMAL je Gruppe, nicht je Spieler.
  // Hier nur gesammelt (teamSummariesByTeamId existiert erst nach diesem Loop); angewendet gleich
  // danach, zusammen mit dem Null-Init aller Teams.
  const duellGruppenBeitraege: Array<{ teamId: string; disciplineId: string; category: DisciplineCategory | null; beitrag: number }> = [];
  // Jede Leistung, deren Gruppe ueber `derivePlayerPointsForDuellGroup()` lief -- s. `istDuellEntry`
  // in der Team-Summen-Schleife unten, warum das eine Menge ist und keine pointSource-Liste mehr.
  const duellPerformanceIds = new Set<string>();
  // TAGESPUNKTE/SPIELTAGSRANG (`lib/foundation/season-matchday-points.ts`): dieselbe
  // Tabellen-Waehrung wie `totalPoints` oben, nur zusaetzlich je Spieltag aufgeschluesselt -- s.
  // `SeasonTableGroupContribution`-Kommentar.
  const tableGroupContributions: SeasonTableGroupContribution[] = [];

  for (const performances of groupedPerformances.values()) {
    const reference = performances[0];
    if (!reference) {
      continue;
    }

    const teamResult = disciplineResultByKey.get(toPerformanceGroupKey(reference)) ?? null;
    const teamTotal = teamResult?.totalScore ?? null;
    const entryWarnings: string[] = [];
    const matchdayResult = matchdayResultById.get(reference.matchdayResultId) ?? null;
    const duellPoints = teamResult
      ? derivePlayerPointsForDuellGroup(gameState, matchdayResult?.matchdayId ?? null, performances, teamResult)
      : null;
    const rankPointDistribution = duellPoints
      ? null
      : deriveRankPointsFromPerformances(gameState, matchdayResult?.matchdayId ?? null, performances, teamResult);
    const pointSource =
      duellPoints?.pointSource ??
      (rankPointDistribution?.pointSource as LedgerPointSource | undefined) ??
      choosePointSource(performances, teamTotal);

    if (teamTotal == null) {
      entryWarnings.push("missing_team_discipline_total");
    }
    if (rankPointDistribution?.warnings.length) {
      entryWarnings.push(...rankPointDistribution.warnings);
    }

    const normalizedEntries = performances.map((performance) => {
      const derivedPoints =
        duellPoints?.pointsByPerformanceId.get(performance.id) ??
        rankPointDistribution?.entries.find((entry) => entry.item === performance)?.points ??
        derivePointsFromPerformance(performance, pointSource, teamTotal);
      if (!isFiniteNumber(derivedPoints)) {
        throw new Error(
          `Could not derive season points for ${performance.id} (${performance.teamId}/${performance.disciplineId}/${performance.disciplineSide}).`,
        );
      }
      const mutatorPpsBonus = isFiniteNumber(performance.mutatorPpsBonus) ? performance.mutatorPpsBonus : 0;
      // Gebuchte PP = Anteil + Mutator-Aufschlag. Ueber den geteilten Helfer, damit
      // die Buehne exakt dieselbe Zahl zeigen kann, die hier gutgeschrieben wird —
      // vorher rechnete die Arena eigenstaendig nur mit dem Anteil.
      const awardedPoints = resolveAwardedPlayerPoints({ pointsAwarded: derivedPoints, mutatorPpsBonus }) ?? 0;
      return {
        performanceId: performance.id,
        matchdayResultId: performance.matchdayResultId,
        matchdayId: matchdayResult?.matchdayId ?? null,
        seasonId,
        teamId: performance.teamId,
        playerId: performance.playerId,
        disciplineId: performance.disciplineId,
        disciplineSide: performance.disciplineSide,
        basePoints: derivedPoints,
        mutatorPpsBonus,
        points: roundValue(awardedPoints, 4),
        pointSource,
        baseValue: performance.baseValue,
        finalPlayerScore: performance.finalPlayerScore,
        rawScoreContribution: performance.scoreContribution,
        rankInTeam: performance.rankInTeam,
        rankInDiscipline: performance.rankInDiscipline,
        isTop10: performance.isTop10,
        isMvpCandidate: performance.isMvpCandidate,
        warnings: [...entryWarnings],
      } satisfies SeasonPlayerPointLedgerEntry;
    });

    // Die Gruppen-Summen-Reconciliation (Σ Spieler-Anteil == Team-Budget) gilt NUR noch fuer
    // Manager-Mode-Zeilen -- eine Duell-Zeile ist per Konstruktion entkoppelt (`totalPoints` kommt
    // unten direkt aus `teamResult.teamPoints`, nicht aus der Spieler-Summe), ein Vergleich gegen den
    // PPS-Totalscore waere hier immer eine falsche Warnung.
    let gruppenTabellenBeitrag: number | null = null;
    if (!duellPoints) {
      const reconciliationTarget = rankPointDistribution?.teamPoints ?? teamTotal;
      const derivedGroupTotal = roundValue(
        normalizedEntries.reduce((sum, entry) => sum + entry.basePoints, 0),
        4,
      );
      // TAGESPUNKTE/SPIELTAGSRANG (s. `tableGroupContributions` unten): fuer Manager-Mode-Zeilen
      // bit-identisch die Σ Spieler-`points` (nicht `basePoints`) dieser Gruppe -- derselbe Wert,
      // der vorher direkt aus `pointEntries` aufsummiert wurde.
      gruppenTabellenBeitrag = roundValue(normalizedEntries.reduce((sum, entry) => sum + entry.points, 0), 4);
      if (reconciliationTarget != null && !isWithinTolerance(derivedGroupTotal, reconciliationTarget)) {
        const warning = `reconciliation_failed:${reference.teamId}:${reference.disciplineId}:${reference.disciplineSide}`;
        warnings.push(warning);
        for (const entry of normalizedEntries) {
          entry.warnings.push(warning);
        }
      }
    } else if (teamResult) {
      for (const performance of performances) {
        duellPerformanceIds.add(performance.id);
      }
      duellGruppenBeitraege.push({
        teamId: reference.teamId,
        disciplineId: reference.disciplineId,
        category: disciplineCategoryById.get(reference.disciplineId) ?? null,
        beitrag: teamResult.teamPoints ?? 0,
      });
      gruppenTabellenBeitrag = teamResult.teamPoints ?? 0;
    }

    if (gruppenTabellenBeitrag != null) {
      tableGroupContributions.push({
        matchdayId: matchdayResult?.matchdayId ?? null,
        teamId: reference.teamId,
        disciplineId: reference.disciplineId,
        points: gruppenTabellenBeitrag,
      });
    }

    pointEntries.push(...normalizedEntries);
  }

  const pointEntriesByPerformanceId = new Map(
    pointEntries.map((entry) => [entry.performanceId, entry] as const),
  );

  const teamSummariesByTeamId = new Map<string, SeasonTeamPointsSummary>();
  const expectedRankPointsByTeamId = new Map<string, number>();
  // Non-Duell-Anteil von `playerDerivedTotal` je Team -- die EINZIGE Groesse, gegen die
  // `expectedRankPointsByTeamId` unten noch verglichen wird (s. Reconciliation-Loop ganz unten).
  // Ein Team mit Duell- UND Manager-Mode-Zeilen in derselben Saison (selten, z.B. eine arena-faehige
  // Disziplin ohne Fixture faellt auf den Rangpfad zurueck) darf durch die jetzt leistungsbasierten
  // Duell-PP nicht faelschlich als `reconciliation_failed` markiert werden.
  //
  // OPUS-REVIEW PR #1296: getrennt als Σ `points` und Σ `mutatorPpsBonus` gefuehrt (statt direkt
  // Σ `basePoints`), damit die Rechnung unten fuer ein reines Manager-Save BIT-IDENTISCH zur alten
  // bleibt: dort war `basePlayerDerivedTotal = round4(playerDerivedTotal - round1(mutatorPpsBonus))`
  // -- `mutatorPpsBonus` ist zu dem Zeitpunkt schon auf EINE Nachkommastelle gerundet. Σ `basePoints`
  // weicht davon um bis zu 0,05 ab und haette `reconciliationStatus` an der 0,2-Toleranzgrenze
  // kippen koennen.
  const managerPlayerDerivedByTeamId = new Map<string, number>();
  const managerMutatorPpsBonusByTeamId = new Map<string, number>();
  for (const team of gameState.teams) {
    teamSummariesByTeamId.set(team.teamId, {
      teamId: team.teamId,
      totalPoints: 0,
      mutatorPpsBonus: 0,
      pointsByArea: { power: 0, speed: 0, mental: 0, social: 0 },
      pointsByDiscipline: Object.fromEntries(disciplineIds.map((disciplineId) => [disciplineId, 0] as const)),
      playerDerivedTotal: 0,
      reconciliationStatus: "missing_player_points",
      warnings: [],
    });
  }

  // PP-BUDGET (Teil A): `totalPoints`/`pointsByDiscipline`/`pointsByArea` einer Duell-Gruppe kommen
  // ab hier direkt aus `teamResult.teamPoints` (2/1/0), GENAU EINMAL je Gruppe -- s. Kommentar an
  // `duellGruppenBeitraege` oben. Die Spieler-Summe (`playerDerivedTotal`) bleibt unten unveraendert
  // Σ `entry.points` ueber ALLE Zeilen (Duell UND Manager-Mode).
  for (const beitrag of duellGruppenBeitraege) {
    const summary = teamSummariesByTeamId.get(beitrag.teamId);
    if (!summary) continue;
    summary.totalPoints = roundValue(summary.totalPoints + beitrag.beitrag, 4);
    summary.pointsByDiscipline[beitrag.disciplineId] = roundValue(
      (summary.pointsByDiscipline[beitrag.disciplineId] ?? 0) + beitrag.beitrag,
      4,
    );
    if (beitrag.category) {
      summary.pointsByArea[beitrag.category] = roundValue(summary.pointsByArea[beitrag.category] + beitrag.beitrag, 4);
    }
  }

  for (const result of seasonDisciplineResults) {
    const summary = teamSummariesByTeamId.get(result.teamId);
    const performances = groupedPerformances.get(toDisciplineResultKey(result)) ?? [];
    if (!summary || performances.length > 0) {
      continue;
    }

    // Eine Duell-Zeile OHNE Performances (keine Spieler erfasst) bucht ihr 2/1/0-Team-Budget, nie
    // den rohen PPS-Totalscore -- sonst wuerde ausgerechnet der leere Rand-Fall die 2/1/0-Oekonomie
    // verlassen, die der Rest dieser Datei fuer Duell-Zeilen gerade erst durchsetzt.
    const istDuell = istDuellWertung(result);
    const beitrag = istDuell ? result.teamPoints ?? 0 : result.totalScore;
    summary.totalPoints = roundValue(summary.totalPoints + beitrag, 4);
    // OPUS-REVIEW PR #1296: dieselbe Tabellen-Waehrung auch fuer Spieltagsrang/Feld-Rennen -- sonst
    // stuende genau dieser Rand-Fall in `totalPoints`, aber nicht in `tableGroupContributions`
    // ("Platz 1 im Spieltag, aber nur 2. in der Saison"). Nur fuer Duell-Zeilen: Manager-Mode-Zeilen
    // ohne Leistungen standen auch vorher nicht in den Tagespunkten (bit-identisch belassen).
    if (istDuell) {
      tableGroupContributions.push({
        matchdayId: matchdayResultById.get(result.matchdayResultId)?.matchdayId ?? null,
        teamId: result.teamId,
        disciplineId: result.disciplineId,
        points: beitrag,
      });
    }
    summary.pointsByDiscipline[result.disciplineId] = roundValue(
      (summary.pointsByDiscipline[result.disciplineId] ?? 0) + beitrag,
      4,
    );
    const category = disciplineCategoryById.get(result.disciplineId);
    if (category) {
      summary.pointsByArea[category] = roundValue(summary.pointsByArea[category] + beitrag, 4);
    }
  }

  const playerSummariesByPlayerId = new Map<string, SeasonPlayerPointsSummary>();
  for (const entry of pointEntries) {
    // MINI-DM-POD-RESOLVE (19.10., Review-Fund 20.10.): "battle_mode_mini_dm_pod_player_score" fehlte
    // hier -- eine Mini-DM-Pod-Zeile wurde dadurch wie eine Manager-Mode-Zeile behandelt und ihre
    // Spieler-PP-Summe ZUSAETZLICH zum schon ueber `duellGruppenBeitraege` gebuchten 2-1-0-0-Budget in
    // `teamSummary.totalPoints` aufaddiert -- echte Doppelzaehlung, gefunden per Season-Sum-Probe
    // (scripts/miss-mini-dm-pod-saisonsumme.ts) an einem echten 20-Spieltage-Battle-Save.
    // PR 4 (21.10.): "battle_mode_mini_dm_ffa_player_score" aus demselben Grund ergaenzt, BEVOR es
    // je an einem echten Save fehlen kann -- derselbe Doppelzaehlungs-Fehler wie oben waere sonst
    // nur eine Frage der Zeit, sobald PR 5 einen FFA-Aufrufer verdrahtet.
    //
    // UND GENAU DAS IST AM 02.11. PASSIERT (Chris: „Alle sind 1v1 Duelle zwischen den teams" — die
    // Tabelle stand bei fast dem Doppelten): der Bahn-Pod (Takeshi's Castle/Staffel, `quelle: "bahn"`)
    // brachte eine fuenfte Quelle `"battle_mode_bahn_pod_player_score"` mit, die in der Liste hier
    // fehlte. Die Rennfahrer-PP landeten damit ZUSAETZLICH zum 2-1-0-0 in `teamSummary.totalPoints`,
    // und `zieheSaisonstandPunkteNach()` (standings-apply-service) schrieb diese Summe nach JEDEM
    // Spieltag in `standings[team].points`. NACHGEMESSEN am Battle-Save „Battle Mode VW – alle Figuren
    // (02.11.)", Saison 1 komplett: H-R Σ teamPoints 57, Tabelle 109,3; die Luecke springt genau an den
    // vier Rennspieltagen (MD6 +17,3, MD8 +9,4, MD12 +13,6, MD14 +12,0 = 52,3) und ist bei 31 von 32
    // Teams auf ±0,05 exakt die Summe der Bahn-PP (das 32., V-W, traegt zusaetzlich seine Formkarten-
    // Strafe). Nach dem Fix: Ledger = Σ teamPoints bei 32 von 32 Teams.
    //
    // Deshalb keine pointSource-Liste mehr, die man beim naechsten neuen Pod-Typ wieder vergisst:
    // Duell-Eintrag ist, was durch `derivePlayerPointsForDuellGroup()` lief (`duellPerformanceIds`).
    // Fuer die vier bisherigen Quellen ist das dieselbe Menge (sie entstehen nur dort).
    const istDuellEntry = duellPerformanceIds.has(entry.performanceId);
    const category = disciplineCategoryById.get(entry.disciplineId) ?? null;
    const playerSummary = playerSummariesByPlayerId.get(entry.playerId) ?? {
      playerId: entry.playerId,
      totalPoints: 0,
      appearances: 0,
      pointsByArea: { power: 0, speed: 0, mental: 0, social: 0 },
      pointsByDiscipline: Object.fromEntries(disciplineIds.map((disciplineId) => [disciplineId, 0] as const)),
      pointsByTeamId: {},
      warnings: [],
    };

    // EINE RUNDUNG AM ENDE (Sichtung 19.12.: Amber 10,2 in der Liste, 10,3 im Profil): Zwischensummen bleiben auf 4 Stellen und
    // werden erst nach der Schleife auf 1 gerundet. Jeder Schritt auf 1 Stelle (2,14 + 3,1 + 0,23 + 4,78) ergab 10,2 statt 10,3.
    playerSummary.totalPoints = roundValue(playerSummary.totalPoints + entry.points, 4);
    playerSummary.appearances += 1;
    playerSummary.pointsByDiscipline[entry.disciplineId] = roundValue(
      (playerSummary.pointsByDiscipline[entry.disciplineId] ?? 0) + entry.points,
      4,
    );
    if (category) {
      playerSummary.pointsByArea[category] = roundValue(playerSummary.pointsByArea[category] + entry.points, 4);
    }
    playerSummary.pointsByTeamId[entry.teamId] = roundValue(
      (playerSummary.pointsByTeamId[entry.teamId] ?? 0) + entry.points,
      4,
    );
    playerSummary.warnings = Array.from(new Set([...playerSummary.warnings, ...entry.warnings]));
    playerSummariesByPlayerId.set(entry.playerId, playerSummary);

    const teamSummary = teamSummariesByTeamId.get(entry.teamId);
    if (teamSummary) {
      // PP-BUDGET (Teil A): `totalPoints`/`pointsByDiscipline`/`pointsByArea` einer Duell-Zeile
      // kommen ausschliesslich aus `duellGruppenBeitraege` oben (einmal je Gruppe, Σ teamPoints) --
      // hier NICHT nochmal aus der (jetzt leistungsbasierten) Spieler-Summe addieren, sonst zaehlte
      // die Duell-PP doppelt und in der falschen Waehrung.
      if (!istDuellEntry) {
        teamSummary.totalPoints = roundValue(teamSummary.totalPoints + entry.points, 4);
        teamSummary.pointsByDiscipline[entry.disciplineId] = roundValue(
          (teamSummary.pointsByDiscipline[entry.disciplineId] ?? 0) + entry.points,
          4,
        );
        if (category) {
          teamSummary.pointsByArea[category] = roundValue(teamSummary.pointsByArea[category] + entry.points, 4);
        }
        managerPlayerDerivedByTeamId.set(
          entry.teamId,
          roundValue((managerPlayerDerivedByTeamId.get(entry.teamId) ?? 0) + entry.points, 4),
        );
        managerMutatorPpsBonusByTeamId.set(
          entry.teamId,
          roundValue((managerMutatorPpsBonusByTeamId.get(entry.teamId) ?? 0) + entry.mutatorPpsBonus, 4),
        );
      }
      teamSummary.mutatorPpsBonus = roundValue(teamSummary.mutatorPpsBonus + entry.mutatorPpsBonus, 4);
      // `playerDerivedTotal` bleibt Σ Spieler-PP ueber ALLE Zeilen (Duell UND Manager-Mode) -- das
      // ist jetzt die "Leistungs-PP"-Spalte fuer Kader-/Liga-Leaders-Ansichten, bewusst entkoppelt
      // von `totalPoints` (der Tabellenpunktzahl) fuer Duell-Saves.
      teamSummary.playerDerivedTotal = roundValue(teamSummary.playerDerivedTotal + entry.points, 4);
      teamSummary.warnings = Array.from(new Set([...teamSummary.warnings, ...entry.warnings]));
    }
  }

  for (const result of seasonDisciplineResults) {
    // Duell-Ergebnisse sind per Konstruktion reconciled (s. `duellGruppenBeitraege` oben) -- dieser
    // Vergleich gilt nur noch fuer Manager-Mode-Zeilen.
    if (istDuellWertung(result)) {
      continue;
    }
    const rankPoints = deriveRankPointsFromPerformances(
      gameState,
      matchdayResultById.get(result.matchdayResultId)?.matchdayId ?? null,
      groupedPerformances.get(toDisciplineResultKey(result)) ?? [],
      result,
    )?.teamPoints;

    if (!isFiniteNumber(rankPoints)) {
      continue;
    }

    expectedRankPointsByTeamId.set(
      result.teamId,
      roundValue((expectedRankPointsByTeamId.get(result.teamId) ?? 0) + rankPoints, 4),
    );
  }

  for (const playerSummary of playerSummariesByPlayerId.values()) {
    playerSummary.totalPoints = roundValue(playerSummary.totalPoints, 1);
    for (const key of Object.keys(playerSummary.pointsByArea) as Array<keyof typeof playerSummary.pointsByArea>) {
      playerSummary.pointsByArea[key] = roundValue(playerSummary.pointsByArea[key], 1);
    }
    for (const key of Object.keys(playerSummary.pointsByDiscipline)) {
      playerSummary.pointsByDiscipline[key] = roundValue(playerSummary.pointsByDiscipline[key] ?? 0, 1);
    }
    for (const key of Object.keys(playerSummary.pointsByTeamId)) {
      playerSummary.pointsByTeamId[key] = roundValue(playerSummary.pointsByTeamId[key] ?? 0, 1);
    }
  }

  for (const teamSummary of teamSummariesByTeamId.values()) {
    teamSummary.totalPoints = roundValue(teamSummary.totalPoints, 1);
    teamSummary.mutatorPpsBonus = roundValue(teamSummary.mutatorPpsBonus, 1);
    teamSummary.pointsByArea = {
      power: roundValue(teamSummary.pointsByArea.power, 1),
      speed: roundValue(teamSummary.pointsByArea.speed, 1),
      mental: roundValue(teamSummary.pointsByArea.mental, 1),
      social: roundValue(teamSummary.pointsByArea.social, 1),
    };
    teamSummary.pointsByDiscipline = Object.fromEntries(
      Object.entries(teamSummary.pointsByDiscipline).map(([disciplineId, value]) => [disciplineId, roundValue(value, 1)] as const),
    );

    const expectedRankPoints = expectedRankPointsByTeamId.get(teamSummary.teamId) ?? 0;

    // NUR der Manager-Mode-Anteil (s. `managerPlayerDerivedByTeamId` oben) -- fuer ein reines
    // Battle-Save ist das 0/0 (kein Manager-Mode-Anteil vorhanden), was unten `"reconciled"` ergibt:
    // eine Duell-Zeile ist per Konstruktion reconciled, s. `duellGruppenBeitraege`.
    const basePlayerDerivedTotal = roundValue(
      (managerPlayerDerivedByTeamId.get(teamSummary.teamId) ?? 0) -
        roundValue(managerMutatorPpsBonusByTeamId.get(teamSummary.teamId) ?? 0, 1),
      4,
    );

    if (basePlayerDerivedTotal === 0 && expectedRankPoints === 0) {
      teamSummary.reconciliationStatus = "reconciled";
      continue;
    }

    if (basePlayerDerivedTotal === 0 && expectedRankPoints > 0) {
      teamSummary.reconciliationStatus = "missing_player_points";
      continue;
    }

    teamSummary.reconciliationStatus =
      expectedRankPoints === 0 || isWithinTolerance(basePlayerDerivedTotal, expectedRankPoints)
        ? "reconciled"
        : "reconciliation_failed";

    if (teamSummary.reconciliationStatus === "reconciliation_failed") {
      const warning = `team_reconciliation_failed:${teamSummary.teamId}`;
      teamSummary.warnings = Array.from(new Set([...teamSummary.warnings, warning]));
      warnings.push(warning);
    }
  }

  return {
    // Eine Quelle ist nur dann eine Quelle, wenn auch Disziplin-Ergebnisse dazu vorliegen —
    // sonst meldete der Ledger im Browser „ich habe Daten" und lieferte trotzdem nichts.
    hasResultSource: resultIdsWithDisciplineCoverage.size > 0,
    pointEntries,
    pointEntriesByPerformanceId,
    teamSummariesByTeamId,
    playerSummariesByPlayerId,
    tableGroupContributions,
    warnings: Array.from(new Set(warnings)),
  };
}
