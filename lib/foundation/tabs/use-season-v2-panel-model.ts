import { useMemo } from "react";

import { getPlayerPortraitInitials, getPlayerPortraitMediaModel, getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { buildTeamObjectiveOverview } from "@/lib/board/team-season-objectives-service";
import {
  getTeamGeneralManager,
  getTeamGeneralManagerProfile,
} from "@/lib/foundation/team-general-managers";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import { buildApronProjection } from "@/lib/finance/apron-projection";
import { buildSaisonstandHoverKader } from "@/lib/foundation/saisonstand-team-hover";
import { getTeamControlSettings, isFrankyOwnedTeamSettings } from "@/lib/foundation/team-control-settings";
import { resolveSeasonDisciplineAreaTotal } from "@/lib/season/season-discipline-area-groups";
import { FACILITY_CATALOG } from "@/lib/facilities/facility-catalog";
import {
  calculateFacilitySeasonUpkeep,
  getFacilityLevel,
  getTeamFacilityState,
} from "@/lib/facilities/facility-effects";
import { hasFinalMatchdayBeenPlayed } from "@/lib/season/season-completion-state";
import { buildTitleRace, maxPointsPerMatchdayFor, type TitleRaceResult } from "@/lib/season/title-race";
import { maxPunkteDesSpieltagsOderStandard } from "@/lib/season/punkte-je-spieltag";
import { isBattleModeSave } from "@/lib/season/game-mode";
import { ligaVonAusSpielstand } from "@/lib/season/liga-raenge";

/** Gebäude-Unterhalt p.a. für ein Team — Summe der Season-Upkeeps aller gebauten
 * Anlagen (gleiche Rechnung wie die Liga-Finanzübersicht, client-safe, kein Leak).
 *
 * EXPORTIERT, weil die Saisonstand-Tabelle auf dem TATSAECHLICH gerenderten Pfad
 * (`use-foundation-shell-router-body-scope.tsx` → `FoundationSeasonV2Panel`) dieselbe Zahl
 * braucht. Dieses Modell hier haengt am nirgends gerenderten `FoundationSeasonV2Host`; waere
 * die Rechnung dort privat geblieben, stuende sie zweimal im Code und driftete auseinander. */
export function computeTeamBuildingCost(gameState: GameState, teamId: string): number {
  const teamFacilities = getTeamFacilityState(gameState, teamId);
  return FACILITY_CATALOG.reduce(
    (sum, entry) => sum + calculateFacilitySeasonUpkeep(entry.facilityId, teamFacilities),
    0,
  );
}

/**
 * DIESELBE RECHNUNG, NUR AUFGESCHLUESSELT — je Anlage statt als Summe. Speist den Gebaeude-Hover im
 * Saisonstand (Chris, 23.08.: „1-4 auf jeden fall direkt umsetzen").
 *
 * Bewusst DIREKT NEBEN `computeTeamBuildingCost` und ueber dieselben zwei Funktionen: die Summe des
 * Hovers muss die Zahl der Spalte ergeben. Eine zweite Herleitung an anderer Stelle waere genau der
 * Fehler, den die GuV gerade hinter sich hat.
 */
export function computeTeamBuildingUpkeepRows(
  gameState: GameState,
  teamId: string,
): Array<{ facilityId: string; label: string; level: number; upkeep: number }> {
  const teamFacilities = getTeamFacilityState(gameState, teamId);
  return FACILITY_CATALOG.map((entry) => ({
    facilityId: entry.facilityId,
    label: entry.label,
    level: getFacilityLevel(teamFacilities, entry.facilityId),
    upkeep: calculateFacilitySeasonUpkeep(entry.facilityId, teamFacilities),
  }));
}

const SEASON_V2_TOP_PLAYER_LIMIT = 32;

type BoardConfidenceMap = ReturnType<typeof buildTeamObjectiveOverview>["boardConfidence"];
type SeasonSnapshotInput = NonNullable<GameState["seasonState"]["seasonSnapshots"]>[number];

/**
 * Player row shape consumed from the parent's `sortedSeasonTopPlayerRows`
 * derivation. Only the fields read by the Season V2 panel model are declared
 * so the (anonymous) source rows stay structurally assignable.
 */
export interface SeasonV2TopPlayerInputRow {
  playerId: string;
  name: string;
  teamId?: string | null;
  teamCode?: string | null;
  teamName?: string | null;
  className?: string | null;
  rank: number;
  pps?: number | null;
  ovr?: number | null;
  /** Ligaweiter OVR-Rang — Grundlage des Star-Tier-Rahmens, NICHT `rank` (der PPs-Rang dieser Liste). */
  ovrRank?: number | null;
  mvs?: number | null;
  ppPow?: number | null;
  ppSpe?: number | null;
  ppMen?: number | null;
  ppSoc?: number | null;
}

export interface SeasonV2DisciplineLeaderboardInput {
  disciplineId: string;
  disciplineName: string;
  players: Array<{
    playerId: string;
    playerName: string;
    teamCode?: string | null;
    appearances: number;
    totalContribution?: number | null;
  }>;
}

export interface UseSeasonV2PanelModelInput {
  gameState: GameState;
  selectedTeamId: string | null;
  sortedSeasonStandRows: TeamManagementSnapshotRow[];
  selectedStandingRow: TeamManagementSnapshotRow | null;
  sortedSeasonTopPlayerRows: SeasonV2TopPlayerInputRow[];
  seasonHistorySnapshots: SeasonSnapshotInput[];
  archivedSeasonDisciplineLeaderboards: SeasonV2DisciplineLeaderboardInput[];
  boardConfidence: BoardConfidenceMap;
  /**
   * Blendet den Meisterschaftskampf aus, auch wenn die LIVE-Saison zufällig gerade im
   * Zeitfenster steckt (letzter Spieltag aktiv, noch nicht durchgespielt): eine archivierte
   * Saison zeigt immer ihren eigenen (abgeschlossenen) Endstand, nie die Live-Berechnung einer
   * anderen Saison. Optional/Default `false`, weil ältere Aufrufer dieses Feld nicht kennen.
   */
  isViewingArchivedSeason?: boolean;
}

function getPlayerPortraitModel(player: Parameters<typeof getPlayerPortraitMediaModel>[0]) {
  return getPlayerPortraitMediaModel(player);
}

/**
 * Season V2 presentation-derivations (Strangler Phase 4.1). Moved verbatim out
 * of `FoundationPageClient` so the giant orchestrator no longer runs this
 * ~300-line map/sort cluster. The host mounts this hook only while the Season
 * V2 tab is active, so the `seasonV2PanelActive` guards from the parent are no
 * longer needed here.
 */
export function useSeasonV2PanelModel({
  gameState,
  selectedTeamId,
  sortedSeasonStandRows,
  selectedStandingRow,
  sortedSeasonTopPlayerRows,
  seasonHistorySnapshots,
  archivedSeasonDisciplineLeaderboards,
  boardConfidence,
  isViewingArchivedSeason = false,
}: UseSeasonV2PanelModelInput) {
  /**
   * Apron-Hochrechnung für die ganze Liga — EINMAL je Tabellenaufbau, nicht je Zeile: Topf und
   * Ausschüttung eines Teams hängen daran, was die anderen 31 zahlen. Die Ränge kommen aus den
   * bereits sortierten Standings-Zeilen, damit die Hochrechnung genau den Rang benutzt, der in
   * derselben Tabelle daneben steht.
   */
  const apronProjection = useMemo(
    () =>
      buildApronProjection({
        gameState,
        rankByTeamId: new Map(sortedSeasonStandRows.map((row) => [row.teamId, row.rank ?? null] as const)),
      }),
    [gameState, sortedSeasonStandRows],
  );

  const standingsRows = useMemo(
    () =>
      sortedSeasonStandRows.map((row) => {
        const logo = getTeamLogoModel(row.team, { variant: "thumb" });
        const generalManager = getTeamGeneralManager(gameState, row.teamId);
        return {
          teamId: row.teamId,
          teamName: row.teamName,
          teamCode: row.teamCode,
          gmName: generalManager?.profile.name ?? null,
          gmTitle: generalManager?.profile.title ?? null,
          gmArchetype: generalManager?.profile.archetype ?? null,
          logoUrl: logo.src,
          logoInitials: logo.initials,
          rank: row.rank ?? null,
          rankDiff: row.rankDiff ?? null,
          points: row.points ?? null,
          pps: row.ppsTotal ?? null,
          pow: resolveSeasonDisciplineAreaTotal(row.disciplineValues, "pow", row.ppsPow),
          spe: resolveSeasonDisciplineAreaTotal(row.disciplineValues, "spe", row.ppsSpe),
          men: resolveSeasonDisciplineAreaTotal(row.disciplineValues, "men", row.ppsMen),
          soc: resolveSeasonDisciplineAreaTotal(row.disciplineValues, "soc", row.ppsSoc),
          cash: row.cash ?? null,
          salaryTotal: row.salaryTotal ?? null,
          buildingCost: computeTeamBuildingCost(gameState, row.teamId),
          guv: row.guv ?? null,
          guvPosten: row.guvPosten ?? null,
          sponsorTotal: row.sponsorTotal ?? null,
          transferNet: row.transferNet ?? row.transfersSeasonValue ?? null,
          apronProjection: (() => {
            const apronRow = apronProjection.byTeamId.get(row.teamId);
            if (!apronRow) {
              return null;
            }
            return {
              nettoDelta: apronRow.nettoDelta,
              rank: apronRow.rank,
              salary: apronRow.salary,
              line1: apronProjection.lines.line1,
              line2: apronProjection.lines.line2,
              frozenLines: apronProjection.frozenLines,
              konjunkturhebel: apronProjection.konjunkturhebel,
              // Fuer den Erklaertext zum Hebel — ohne ihn nennt der Hover die Drosselung ohne ihre
              // Ursache (Meldung `6fv43h`).
              salaryFactor: apronProjection.salaryFactor,
              gedeckelt: apronRow.gedeckelt,
            };
          })(),
          marketValueTotal: row.marketValueTotal ?? null,
          // Einmal je Zeile, nicht je Mausbewegung — siehe `saisonstand-team-hover.ts`.
          hoverKader: buildSaisonstandHoverKader(gameState, row.teamId),
          // Die TEILE der Zahlenspalten fuer die Hovers (Chris, 23.08.). Sie stehen im Datensatz
          // getrennt; gezeigt wurde bisher nur die Summe.
          sponsorBasis: row.sponsorBasis ?? null,
          sponsorRank: row.sponsorRank ?? null,
          sponsorSeason: row.sponsorSeason ?? null,
          transferBuyCount: row.transferBuyCount ?? null,
          transferSellCount: row.transferSellCount ?? null,
          transferBuyTotal: row.transferBuyTotal ?? null,
          transferSellTotal: row.transferSellTotal ?? null,
          buildingUpkeep: computeTeamBuildingUpkeepRows(gameState, row.teamId),
          disciplineValues: {
            bonuspunkte: row.disciplineValues.bonuspunkte ?? null,
            tdm: row.disciplineValues.tdm ?? null,
            mini_dm: row.disciplineValues.mini_dm ?? null,
            gewichtheben: row.disciplineValues.gewichtheben ?? null,
            hockey: row.disciplineValues.hockey ?? null,
            breaking: row.disciplineValues.breaking ?? null,
            staffel: row.disciplineValues.staffel ?? null,
            time_trial: row.disciplineValues.time_trial ?? null,
            spurt: row.disciplineValues.spurt ?? null,
            climbing: row.disciplineValues.climbing ?? null,
            fechten: row.disciplineValues.fechten ?? null,
            schach: row.disciplineValues.schach ?? null,
            takeshi: row.disciplineValues.takeshi ?? null,
            tennis: row.disciplineValues.tennis ?? null,
            i_spy: row.disciplineValues.i_spy ?? null,
            wettessen: row.disciplineValues.wettessen ?? null,
            basketball: row.disciplineValues.basketball ?? null,
            football: row.disciplineValues.football ?? null,
            battlefield: row.disciplineValues.battlefield ?? null,
            eiskunst: row.disciplineValues.eiskunst ?? null,
            showcase: row.disciplineValues.showcase ?? null,
          },
          rosterCount: row.rosterCount ?? 0,
          avgContractLength: row.avgContractLength ?? null,
          isSelected: selectedTeamId === row.teamId,
          // Chris, Spieltage-Screenshot: „das eigene team hervorheben und das von franky bzw alle
          // menschlich gesteuerten". Dasselbe Feld wie auf dem tatsaechlich gerenderten Pfad
          // (`use-foundation-shell-router-body-scope.tsx`) — hier ebenso ECHT berechnet, nicht als
          // Stub, obwohl dieses Modell am nirgends gerenderten `FoundationSeasonV2Host` haengt (s.
          // Kommentar an `computeTeamBuildingCost` oben): der Typvertrag gilt fuer beide Pfade.
          isFrankyTeam: isFrankyOwnedTeamSettings(getTeamControlSettings(gameState, row.teamId)),
          // Saisonübergreifende Rang-/Punkte-Historie (nur vom "Neuer
          // Look"-Saisonstand gelesen; der bestehende Render ignoriert sie).
          historicalPointsBySeason: row.historicalPointsBySeason ?? [],
        };
      }),
    [apronProjection, gameState, selectedTeamId, sortedSeasonStandRows],
  );

  /**
   * Meisterschaftskampf am letzten Spieltag (Chris' Wunsch, `lib/season/title-race.ts`).
   *
   * `buildTitleRace` selbst kennt keinen Kalender — der Aufrufer muss das Zeitfenster
   * sicherstellen. Zwei Bedingungen, beide müssen gelten:
   *  - letzter Spieltag AKTIV (gleiches Muster wie `season-completion-state.ts:47`),
   *  - dieser Spieltag noch NICHT durchgespielt (`hasFinalMatchdayBeenPlayed`) — sonst
   *    stünde die Hervorhebung noch da, wenn der Titel längst feststeht.
   * Außerhalb dieses Fensters (und beim Blick in eine archivierte Saison, die eigene,
   * abgeschlossene Zahlen trägt) ist `titleRace` `null` — die UI zeigt dann nichts.
   *
   * Rechnet mit `standingsRows[].points` — GENAU dem Stand, den die Tabelle daneben zeigt.
   * Dadurch können Rechnung und Anzeige nie auseinanderlaufen.
   */
  const titleRace = useMemo<TitleRaceResult | null>(() => {
    if (isViewingArchivedSeason) {
      return null;
    }
    const matchdayIds = gameState.season.matchdayIds ?? [];
    const isLastMatchdayActive = gameState.season.currentMatchday >= matchdayIds.length;
    if (!isLastMatchdayActive || hasFinalMatchdayBeenPlayed(gameState)) {
      return null;
    }
    // Battle-Spielstand: Duellpunkte, höchstens 2 x 2 = 4 je Spieltag, mit Großdisziplinen bis 6 (nicht die alte Faustzahl 39,6);
    // je Liga gerechnet, weil jede Liga ihre eigene Tabelle hat (`lib/season/title-race.ts`).
    const ligaVon = ligaVonAusSpielstand(gameState);
    return buildTitleRace(
      standingsRows.map((row) => ({ teamId: row.teamId, points: row.points, liga: ligaVon ? ligaVon(row.teamId) : null })),
      // PUNKTE NACH GROESSE (07.12.): Obergrenze des letzten Spieltags aus dem Spielplan (4, 5 oder 6), sonst die alte Faustzahl.
      {
        maxPointsPerMatchday: isBattleModeSave(gameState)
          ? maxPunkteDesSpieltagsOderStandard(gameState, matchdayIds[matchdayIds.length - 1] ?? "")
          : maxPointsPerMatchdayFor(false),
        remainingMatchdays: 1,
      },
    );
  }, [gameState, isViewingArchivedSeason, standingsRows]);

  const topPlayers = useMemo(() => {
    const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
    return sortedSeasonTopPlayerRows.slice(0, SEASON_V2_TOP_PLAYER_LIMIT).map((row) => {
      const player = playerById.get(row.playerId) ?? null;
      const portrait = player ? getPlayerPortraitModel(player) : { src: null, initials: getPlayerPortraitInitials(row.name) };
      return {
        playerId: row.playerId,
        name: row.name,
        teamId: row.teamId ?? null,
        teamCode: row.teamCode ?? null,
        teamName: row.teamName ?? null,
        className: row.className ?? null,
        portraitUrl: portrait.src,
        portraitInitials: portrait.initials,
        rank: row.rank,
        pps: row.pps ?? null,
        ovr: row.ovr ?? null,
        ovrRank: row.ovrRank ?? null,
        mvs: row.mvs ?? null,
        ppPow: row.ppPow ?? null,
        ppSpe: row.ppSpe ?? null,
        ppMen: row.ppMen ?? null,
        ppSoc: row.ppSoc ?? null,
      };
    });
  }, [gameState.players, sortedSeasonTopPlayerRows]);

  const playerRows = useMemo(() => {
    const playerById = new Map(gameState.players.map((player) => [player.id, player] as const));
    return sortedSeasonTopPlayerRows.map((row) => {
      const player = playerById.get(row.playerId) ?? null;
      const portrait = player ? getPlayerPortraitModel(player) : { src: null, initials: getPlayerPortraitInitials(row.name) };
      return {
        playerId: row.playerId,
        name: row.name,
        teamId: row.teamId ?? null,
        teamCode: row.teamCode ?? null,
        teamName: row.teamName ?? null,
        className: row.className ?? null,
        portraitUrl: portrait.src,
        portraitInitials: portrait.initials,
        rank: row.rank,
        pps: row.pps ?? null,
        ovr: row.ovr ?? null,
        ovrRank: row.ovrRank ?? null,
        mvs: row.mvs ?? null,
        ppPow: row.ppPow ?? null,
        ppSpe: row.ppSpe ?? null,
        ppMen: row.ppMen ?? null,
        ppSoc: row.ppSoc ?? null,
      };
    });
  }, [gameState.players, sortedSeasonTopPlayerRows]);

  const selectedTeamSummary = useMemo(() => {
    if (!selectedStandingRow) {
      return null;
    }
    return {
      teamId: selectedStandingRow.teamId,
      teamName: selectedStandingRow.teamName,
      teamCode: selectedStandingRow.teamCode,
      rank: selectedStandingRow.rank ?? null,
      points: selectedStandingRow.points ?? null,
      pps: selectedStandingRow.ppsTotal ?? null,
      cash: selectedStandingRow.cash ?? null,
      salaryTotal: selectedStandingRow.salaryTotal ?? null,
      guv: selectedStandingRow.guv ?? null,
      sponsorTotal: selectedStandingRow.sponsorTotal ?? null,
      marketValueTotal: selectedStandingRow.marketValueTotal ?? null,
    };
  }, [selectedStandingRow]);

  const leaderTeam = standingsRows[0] ?? null;

  const momentumTeam = useMemo(
    () =>
      [...standingsRows]
        .filter((row) => (row.rankDiff ?? 0) > 0)
        .sort(
          (left, right) =>
            (right.rankDiff ?? 0) - (left.rankDiff ?? 0) ||
            (left.rank ?? Number.POSITIVE_INFINITY) - (right.rank ?? Number.POSITIVE_INFINITY),
        )[0] ??
      standingsRows[1] ??
      null,
    [standingsRows],
  );

  const pressureTeam = useMemo(
    () =>
      [...standingsRows].sort((left, right) => {
        const leftPressure =
          (left.salaryTotal ?? 0) / Math.max(1, Math.abs(left.cash ?? 0) + Math.abs(left.salaryTotal ?? 0)) +
          ((left.guv ?? 0) < 0 ? Math.abs(left.guv ?? 0) / 1000 : 0);
        const rightPressure =
          (right.salaryTotal ?? 0) / Math.max(1, Math.abs(right.cash ?? 0) + Math.abs(right.salaryTotal ?? 0)) +
          ((right.guv ?? 0) < 0 ? Math.abs(right.guv ?? 0) / 1000 : 0);
        return rightPressure - leftPressure;
      })[0] ?? null,
    [standingsRows],
  );

  const archiveRows = useMemo(
    () =>
      seasonHistorySnapshots.map((snapshot) => ({
        seasonId: snapshot.seasonId,
        seasonName: snapshot.seasonName,
        archivedAt: snapshot.archivedAt ?? null,
        teamCount: snapshot.finalStandings.length,
        playerCount: snapshot.playerPerformances.length,
      })),
    [seasonHistorySnapshots],
  );

  const gmRows = useMemo(
    () =>
      gameState.teams
        .map((team) => {
          const logo = getTeamLogoModel(team, { variant: "thumb" });
          const generalManager = getTeamGeneralManager(gameState, team.teamId);
          const teamBoardConfidence = boardConfidence[team.teamId] ?? null;
          const snapshotHistory = seasonHistorySnapshots
            .map((snapshot) => {
              const snapshotGm = snapshot.gmAssignments?.find((entry) => entry.teamId === team.teamId) ?? null;
              if (!snapshotGm) return null;
              return {
                seasonId: snapshot.seasonId,
                seasonName: snapshot.seasonName,
                gmId: snapshotGm.gmId,
                gmName: snapshotGm.gmName,
                gmTitle: snapshotGm.gmTitle,
                source: snapshotGm.source,
                boardConfidenceValue: snapshotGm.boardConfidenceValue ?? null,
                boardPressure: snapshotGm.boardPressure ?? null,
                previousGmId: snapshotGm.previousGmId ?? null,
                dismissalReason: snapshotGm.dismissalReason ?? null,
              };
            })
            .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
          const currentHistory = generalManager
            ? [
                {
                  seasonId: gameState.season.id,
                  seasonName: gameState.season.name,
                  gmId: generalManager.profile.gmId,
                  gmName: generalManager.profile.name,
                  gmTitle: generalManager.profile.title,
                  source: generalManager.assignment.source,
                  boardConfidenceValue: teamBoardConfidence?.value ?? null,
                  boardPressure: teamBoardConfidence?.pressure ?? null,
                  previousGmId: generalManager.assignment.previousGmId ?? null,
                  dismissalReason: generalManager.assignment.dismissalReason ?? null,
                },
              ]
            : [];
          return {
            teamId: team.teamId,
            teamName: team.name,
            teamCode: team.shortCode,
            logoUrl: logo.src,
            logoInitials: logo.initials,
            gmId: generalManager?.profile.gmId ?? null,
            gmName: generalManager?.profile.name ?? null,
            gmTitle: generalManager?.profile.title ?? null,
            gmArchetype: generalManager?.profile.archetype ?? null,
            description: generalManager?.profile.description ?? null,
            marketDoctrine: generalManager?.profile.marketDoctrine ?? null,
            lineupDoctrine: generalManager?.profile.lineupDoctrine ?? null,
            facilityPriorities: generalManager?.profile.facilityPriorities ?? [],
            preferredTraits: generalManager?.profile.preferredTraits ?? [],
            influencePct: generalManager?.assignment.influencePct ?? null,
            source: generalManager?.assignment.source ?? null,
            assignedSeasonId: generalManager?.assignment.assignedSeasonId ?? null,
            boardConfidenceValue: teamBoardConfidence?.value ?? null,
            boardPressure: teamBoardConfidence?.pressure ?? null,
            previousGmId: generalManager?.assignment.previousGmId ?? null,
            dismissalReason: generalManager?.assignment.dismissalReason ?? null,
            history: [...currentHistory, ...snapshotHistory].map((entry) => {
              const profile = getTeamGeneralManagerProfile(entry.gmId);
              return {
                ...entry,
                gmTitle: entry.gmTitle || profile?.title || entry.gmId,
                gmName: entry.gmName || profile?.name || entry.gmId,
              };
            }),
          };
        })
        .sort(
          (left, right) =>
            (right.boardPressure ?? 0) - (left.boardPressure ?? 0) ||
            left.teamName.localeCompare(right.teamName, "de"),
        ),
    [boardConfidence, gameState, seasonHistorySnapshots],
  );

  const disciplineLeaders = useMemo(
    () =>
      archivedSeasonDisciplineLeaderboards
        .map((discipline) => {
          const leader = discipline.players[0] ?? null;
          if (!leader) {
            return null;
          }
          return {
            disciplineId: discipline.disciplineId,
            disciplineName: discipline.disciplineName,
            playerId: leader.playerId,
            playerName: leader.playerName,
            teamCode: leader.teamCode ?? null,
            appearances: leader.appearances,
            totalContribution: leader.totalContribution ?? null,
          };
        })
        .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
        .slice(0, 8),
    [archivedSeasonDisciplineLeaderboards],
  );

  return {
    standingsRows,
    topPlayers,
    playerRows,
    selectedTeamSummary,
    leaderTeam,
    momentumTeam,
    pressureTeam,
    archiveRows,
    gmRows,
    disciplineLeaders,
    titleRace,
  };
}
