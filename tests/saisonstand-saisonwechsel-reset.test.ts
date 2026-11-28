import { describe, expect, it } from "vitest";

import type { Discipline, GameState, Player, Team } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { createPlayerBaselineFromPlayer } from "@/lib/players/player-baseline-service";
import type { LeagueTier } from "@/lib/season/league-split";
import { buildArchivedSeasonStandingsOverviewItems } from "@/lib/season/archived-standings-overview";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { zieheSaisonstandPunkteNach } from "@/lib/standings/saisonstand-punkte-nachbuchung";
import { summiereSaisonBilanz } from "@/lib/standings/standings-bilanz";
import {
  baueSaisonstandZeilen,
  standingsFeedFuerSaison,
  type SeasonStandingsFeed,
} from "@/lib/foundation/tabs/saisonstand-zeilen-quelle";

const {
  applyPreSeasonNextSeasonSetupLightweight,
  buildPreSeasonNextSeasonSetupToken,
} = await import("@/lib/season/preseason-workflow-service");

/**
 * WÄCHTER: SAISONSTAND NACH DEM SAISONWECHSEL (Chris, 28.11.: „nach dem ersten spieltag in der neuen
 * season wurde der saisonstand gar nicht auf 0 gesetzt!").
 *
 * Am Live-Abbild stand in „Season 2 · nach Spieltag 1" bei Death Peaches 0-0-2 und 45 Punkte — die
 * 45 waren die S1-Endpunkte aus dem Saisonarchiv. Der gebuchte Stand war richtig; die Tabelle übernahm
 * einen Saisonstand-Feed, der für `season-1` angefragt war und nach dem Wechsel als ARCHIV zurückkam.
 *
 * Kette dieses Tests: Saison 1 gebucht (32 Teams, 2×16) → echter Saisonwechsel durch die Produktions-
 * pipeline (`applyPreSeasonNextSeasonSetupLightweight`) → Spieltag 1 der Saison 2 gebucht (Duelle,
 * Nachbuchung aus dem Ledger) → die Tabelle zeigt NUR S2-Punkte, auch mit dem veralteten Archiv-Feed;
 * das S1-Archiv bleibt unverändert und erscheint nur, wenn Saison 1 gewählt ist.
 */

const DISCIPLINES: Discipline[] = [
  { id: "tdm", name: "TDM", category: "power", weight: 1, playerCount: 2 },
  { id: "fechten", name: "Fechten", category: "speed", weight: 1, playerCount: 2 },
  { id: "schach", name: "Schach", category: "mental", weight: 1, playerCount: 2 },
  { id: "showcase", name: "Showcase", category: "social", weight: 1, playerCount: 2 },
];
const MATCHDAYS = 10;

function createPlayer(id: string): Player {
  return {
    id,
    name: id,
    rating: 60,
    marketValue: 10,
    salaryDemand: 1,
    className: "Berserker",
    race: "Human",
    alignment: "N",
    gender: "x",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 50, spe: 50, men: 50, soc: 50 },
    attributeSheetStats: {
      power: 30, health: 30, stamina: 30, intelligence: 30, awareness: 30, determination: 30,
      speed: 30, dexterity: 30, charisma: 30, will: 30, spirit: 30, torment: 30,
    },
    preferredDisciplineIds: [],
    disciplineRatings: { tdm: 30 },
    disciplineTierCounts: { above20: 1, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 0,
    form: 0,
    potential: 0,
  };
}

/** Saison 1 zu Ende: Liga 1 hat 47..32, Liga 2 hat 31..16 Punkte (je Liga Rang 1..16). */
function buildSeasonOneEndSave(): PersistedSaveGame {
  const teams: Team[] = [];
  const leagueByTeamId: Record<string, LeagueTier> = {};
  for (const liga of ["liga1", "liga2"] as const) {
    for (let index = 1; index <= 16; index += 1) {
      const teamId = `${liga === "liga1" ? "L1" : "L2"}-${String(index).padStart(2, "0")}`;
      teams.push({
        teamId,
        shortCode: teamId,
        name: teamId,
        budget: 200,
        cash: 200,
        identityId: `ident-${teamId}`,
        humanControlled: teamId === "L2-01",
        rosterLimit: 12,
      });
      leagueByTeamId[teamId] = liga;
    }
  }
  const standings: GameState["seasonState"]["standings"] = Object.fromEntries(
    teams.map((team, index) => {
      const inLiga = index % 16;
      return [team.teamId, { points: (index < 16 ? 47 : 31) - inLiga, rank: inLiga + 1 }];
    }),
  );
  const matchdayIds = Array.from({ length: MATCHDAYS }, (_, index) => `md-${index + 1}`);
  const players = [createPlayer("p-1"), createPlayer("p-2")];
  const stamp = "2026-11-20T00:00:00.000Z";
  const gameState: GameState = {
    gamePhase: "season_review",
    season: { id: "season-1", name: "Season 1", year: 1, currentMatchday: MATCHDAYS, matchdayIds },
    seasonState: {
      seasonId: "season-1",
      schedule: [{ id: "fixture-s1", homeTeamId: "L1-01", awayTeamId: "L1-02", matchdayId: "md-1", status: "resolved" }],
      standings,
      leagueByTeamId,
      teamFacilities: {},
      formCards: [],
      lineupDrafts: [],
      standingsApplyLogs: matchdayIds.map((matchdayId) => ({
        id: `standings-${matchdayId}`,
        saveId: "save-1",
        seasonId: "season-1",
        matchdayId,
        action: "apply" as const,
        payload: { idempotencyKey: `s-${matchdayId}`, totalTeams: 32, appliedTeams: 32, tieGroupsCount: 0, previewWarningsCount: 0 },
        createdAt: stamp,
      })),
      cashPrizeApplyLogs: matchdayIds.map((matchdayId) => ({
        id: `cash-${matchdayId}`,
        saveId: "save-1",
        seasonId: "season-1",
        matchdayId,
        action: "apply" as const,
        payload: { idempotencyKey: `c-${matchdayId}`, totalTeams: 32, appliedTeams: 32, totalPrizeMoney: 10 },
        createdAt: stamp,
      })),
      matchdayResults: matchdayIds.map((matchdayId) => ({
        id: `result-${matchdayId}`,
        saveId: "save-1",
        seasonId: "season-1",
        matchdayId,
        status: "preview_applied" as const,
        sourceVersion: "test",
        teamsTotal: 32,
        teamsReady: 32,
        teamsUnderfilled: 0,
        teamsMissingLineup: 0,
        teamsInvalidLineup: 0,
        teamsMissingScoreCoverage: 0,
        warningsCount: 0,
        createdAt: stamp,
        updatedAt: stamp,
      })),
      disciplineResults: [
        { id: "s1-d1", matchdayResultId: "result-md-1", teamId: "L1-01", disciplineId: "tdm", disciplineSide: "d1", rank: 1, baseScore: 20, totalScore: 24, readinessStatus: "ready", warnings: [], createdAt: stamp },
        { id: "s1-d2", matchdayResultId: "result-md-1", teamId: "L2-01", disciplineId: "tdm", disciplineSide: "d1", rank: 2, baseScore: 18, totalScore: 20, readinessStatus: "ready", warnings: [], createdAt: stamp },
      ],
      playerDisciplinePerformances: [
        { id: "perf-1", matchdayResultId: "result-md-1", teamId: "L1-01", playerId: "p-1", activePlayerId: "r-1", disciplineId: "tdm", disciplineSide: "d1", slotIndex: 0, baseValue: 30, finalPlayerScore: 40, scoreContribution: 12, rankInTeam: 1, rankInDiscipline: 1, isTop10: true, isMvpCandidate: true, storyWeight: null, createdAt: stamp },
        { id: "perf-2", matchdayResultId: "result-md-1", teamId: "L2-01", playerId: "p-2", activePlayerId: "r-2", disciplineId: "tdm", disciplineSide: "d1", slotIndex: 0, baseValue: 30, finalPlayerScore: 35, scoreContribution: 10, rankInTeam: 1, rankInDiscipline: 2, isTop10: true, isMvpCandidate: false, storyWeight: null, createdAt: stamp },
      ],
    } as GameState["seasonState"],
    matchdayState: { matchdayId: matchdayIds[MATCHDAYS - 1]!, status: "resolved", pendingTeamIds: [], resolvedFixtureIds: ["fixture-s1"] },
    teams,
    teamIdentities: [],
    players,
    playerBaselines: players.map((player) => createPlayerBaselineFromPlayer(player, { source: "seed", createdAt: stamp })),
    disciplines: DISCIPLINES,
    rosters: [
      { id: "r-1", teamId: "L1-01", playerId: "p-1", salary: 1, upkeep: 1, contractLength: 3, joinedSeasonId: "season-1" },
      { id: "r-2", teamId: "L2-01", playerId: "p-2", salary: 1, upkeep: 1, contractLength: 3, joinedSeasonId: "season-1" },
    ],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    mappingReport: {
      mappingSource: "test",
      teamSource: "test",
      generatedAt: stamp,
      processedMappingRows: 0,
      importedPlayerCount: players.length,
      matchedRosterCount: 2,
      teamCount: teams.length,
      unmappedPlayers: [],
      teamsWithoutPlayers: [],
      mappingRowsWithoutPlayerMatch: [],
      duplicateMappedPlayers: [],
      unknownTeamCodes: [],
      duplicateTeamCodes: [],
      warnings: [],
    },
  };
  return { saveId: "save-1", name: "Test", status: "active", createdAt: stamp, updatedAt: stamp, gameState };
}

function saisonwechsel(sourceSave: PersistedSaveGame): GameState {
  let next: GameState | null = null;
  const previous = process.env.OLY_TRANSFER_PIPELINE_FAST;
  process.env.OLY_TRANSFER_PIPELINE_FAST = "1";
  try {
    const persistence = {
      bootstrapSingleplayerSave: () => ({ save: sourceSave, createdFromSeed: false }),
      getActiveSave: () => sourceSave,
      getSaveById: () => sourceSave,
      saveSingleplayerState: (saveId: string, gameState: GameState) => {
        next = gameState;
        return { ...sourceSave, saveId, gameState };
      },
    } as unknown as PersistenceService;
    const token = buildPreSeasonNextSeasonSetupToken(sourceSave).confirmToken;
    expect(applyPreSeasonNextSeasonSetupLightweight(sourceSave, token, persistence).applied).toBe(true);
  } finally {
    if (previous === undefined) delete process.env.OLY_TRANSFER_PIPELINE_FAST;
    else process.env.OLY_TRANSFER_PIPELINE_FAST = previous;
  }
  if (!next) throw new Error("Saisonwechsel hat keinen Spielstand geschrieben.");
  return next;
}

/** Spieltag 1 der Saison 2: je Liga-Paarung gewinnt das Heimteam beide Duelle (4:0 Punkte). */
function bucheSpieltagEins(gameState: GameState): GameState {
  const seasonId = gameState.season.id;
  const matchdayId = gameState.season.matchdayIds[0]!;
  const resultId = `result-${seasonId}-${matchdayId}`;
  const stamp = "2026-11-27T11:16:30.813Z";
  const paarungen = gameState.seasonState.schedule.filter((fixture) => fixture.matchdayId === matchdayId);
  const disciplineResults = paarungen.flatMap((fixture, index) =>
    (["d1", "d2"] as const).flatMap((side) =>
      [
        { teamId: fixture.homeTeamId, opponentTeamId: fixture.awayTeamId, teamPoints: 2, rank: 1 },
        { teamId: fixture.awayTeamId, opponentTeamId: fixture.homeTeamId, teamPoints: 0, rank: 2 },
      ].map((seite) => ({
        id: `dr-${index}-${side}-${seite.teamId}`,
        matchdayResultId: resultId,
        teamId: seite.teamId,
        opponentTeamId: seite.opponentTeamId,
        disciplineId: side === "d1" ? "tdm" : "schach",
        disciplineSide: side,
        rank: seite.rank,
        baseScore: 10,
        totalScore: 10,
        readinessStatus: "ready" as const,
        warnings: [],
        teamPoints: seite.teamPoints,
        pointSource: "battle_mode_arena_win_draw_loss",
        resolutionSource: "arena" as const,
        createdAt: stamp,
      })),
    ),
  );
  const gebucht: GameState = {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      matchdayResults: [
        ...(gameState.seasonState.matchdayResults ?? []),
        {
          id: resultId,
          saveId: "save-1",
          seasonId,
          matchdayId,
          status: "preview_applied",
          sourceVersion: "test",
          teamsTotal: 32,
          teamsReady: 32,
          teamsUnderfilled: 0,
          teamsMissingLineup: 0,
          teamsInvalidLineup: 0,
          teamsMissingScoreCoverage: 0,
          warningsCount: 0,
          createdAt: stamp,
          updatedAt: stamp,
        },
      ],
      disciplineResults: [...(gameState.seasonState.disciplineResults ?? []), ...disciplineResults] as GameState["seasonState"]["disciplineResults"],
    },
  };
  const nachbuchung = zieheSaisonstandPunkteNach(gebucht, seasonId);
  expect(nachbuchung.uebersprungen).toBeNull();
  return nachbuchung.gameState;
}

function punkteAusZeilen(rows: Array<{ teamId: string; points?: number | null }>) {
  return new Map(rows.map((row) => [row.teamId, row.points ?? null] as const));
}

describe("Saisonstand nach dem Saisonwechsel (Chris 28.11.)", () => {
  const sourceSave = buildSeasonOneEndSave();
  const s1Punkte = new Map(Object.entries(sourceSave.gameState.seasonState.standings).map(([id, s]) => [id, s.points]));
  const nachWechsel = saisonwechsel(sourceSave);
  const s2 = bucheSpieltagEins(nachWechsel);
  const s1Archiv = s2.seasonState.seasonSnapshots?.find((snapshot) => snapshot.seasonId === "season-1") ?? null;
  // Erwartung aus den gebuchten S2-Spieltagen selbst: Σ teamPoints je Team.
  const s2Erwartet = new Map<string, number>(s2.teams.map((team) => [team.teamId, 0]));
  for (const row of s2.seasonState.disciplineResults ?? []) {
    if (!row.matchdayResultId.includes("season-2")) continue;
    s2Erwartet.set(row.teamId, (s2Erwartet.get(row.teamId) ?? 0) + (row.teamPoints ?? 0));
  }

  it("der Saisonwechsel setzt den gebuchten Saisonstand auf 0 und archiviert Saison 1 unverändert", () => {
    expect(nachWechsel.season.id).toBe("season-2");
    for (const team of nachWechsel.teams) {
      expect(nachWechsel.seasonState.standings[team.teamId]?.points ?? 0).toBe(0);
    }
    expect(s1Archiv).not.toBeNull();
    for (const row of s1Archiv!.finalStandings) {
      expect(row.points).toBe(s1Punkte.get(row.teamId));
    }
    // Auf-/Abstieg aus der S1-Endtabelle: L2-01..03 hoch, L1-14..16 runter.
    expect(s2.seasonState.leagueByTeamId?.["L2-01"]).toBe("liga1");
    expect(s2.seasonState.leagueByTeamId?.["L1-16"]).toBe("liga2");
  });

  it("nach Spieltag 1 trägt der gebuchte Stand (Sponsor, Vorstand, Auf-/Abstieg) nur S2-Punkte", () => {
    expect([...s2Erwartet.values()].some((p) => p > 0)).toBe(true);
    for (const team of s2.teams) {
      expect(s2.seasonState.standings[team.teamId]?.points).toBe(s2Erwartet.get(team.teamId));
    }
    const serverZeilen = punkteAusZeilen(buildTeamSeasonOverviewRows({ gameState: s2 }));
    for (const team of s2.teams) expect(serverZeilen.get(team.teamId) ?? 0).toBe(s2Erwartet.get(team.teamId));
    const bilanz = summiereSaisonBilanz(s2, "season-2");
    const aufsteiger = bilanz?.get("L2-01");
    expect((aufsteiger?.siege ?? 0) + (aufsteiger?.niederlagen ?? 0)).toBe(2);
  });

  it("die Tabelle der laufenden Saison übernimmt keinen Archiv-Feed der Vorsaison (der Live-Fehler)", () => {
    const veralteterFeed: SeasonStandingsFeed = {
      items: buildArchivedSeasonStandingsOverviewItems(s1Archiv!) as unknown as NonNullable<SeasonStandingsFeed>["items"],
      source: { kind: "season_snapshot" },
      scope: { saveId: "save-1", seasonId: "season-1" },
    };
    expect(standingsFeedFuerSaison(veralteterFeed, "season-2", "season-2")).toBeNull();
    // Auch ein Archiv-Feed ohne Saisonangabe gilt nie für die laufende Saison.
    expect(standingsFeedFuerSaison({ ...veralteterFeed, scope: null }, "season-2", "season-2")).toBeNull();

    for (const vollstaendig of [true, false]) {
      const rows = baueSaisonstandZeilen({
        gameState: s2,
        activeSaveId: "save-1",
        gezeigteSaisonId: "season-2",
        seasonStandingsFeed: veralteterFeed,
        seasonManagementFeed: null,
        teamOverviewSlice: { enabled: true, rows: [], error: null },
        vollstaendig,
      });
      const punkte = punkteAusZeilen(rows);
      for (const team of s2.teams) {
        expect(punkte.get(team.teamId), `${team.teamId} (vollständig=${vollstaendig})`).toBe(s2Erwartet.get(team.teamId));
      }
    }
  });

  it("Saison 1 gewählt: die Tabelle zeigt das unveränderte S1-Archiv", () => {
    const archivFeed: SeasonStandingsFeed = {
      items: buildArchivedSeasonStandingsOverviewItems(s1Archiv!) as unknown as NonNullable<SeasonStandingsFeed>["items"],
      source: { kind: "season_snapshot" },
      scope: { saveId: "save-1", seasonId: "season-1" },
    };
    const rows = baueSaisonstandZeilen({
      gameState: s2,
      activeSaveId: "save-1",
      gezeigteSaisonId: "season-1",
      seasonStandingsFeed: archivFeed,
      seasonManagementFeed: null,
      teamOverviewSlice: { enabled: true, rows: [], error: null },
      vollstaendig: true,
    });
    const punkte = punkteAusZeilen(rows);
    for (const team of s2.teams) expect(punkte.get(team.teamId)).toBe(s1Punkte.get(team.teamId));
  });
});
