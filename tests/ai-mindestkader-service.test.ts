import { beforeEach, describe, expect, it, vi } from "vitest";

// Diese Datei prüft die Buchung zum Marktpreis (alter Preis); die Regel „Vereinslose ablösefrei“ steht in tests/vereinslos-abloese-kauf.test.ts.
process.env.OLY_VEREINSLOS_ABLOESE = "alt";

import type { GameState, Player, PlayerInjuryHistoryRecord, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { makePlayer, makeRosterEntry, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const persistenceState = {
  save: null as { saveId: string; gameState: GameState } | null,
};

vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => ({
    getSaveById: (saveId: string) => (persistenceState.save?.saveId === saveId ? persistenceState.save : null),
    saveSingleplayerState: (saveId: string, nextState: GameState) => {
      if (persistenceState.save && persistenceState.save.saveId === saveId) {
        persistenceState.save = { ...persistenceState.save, gameState: nextState };
      }
      return persistenceState.save;
    },
    getActiveSave: () => persistenceState.save,
    bootstrapSingleplayerSave: () => ({ save: persistenceState.save, createdFromSeed: false }),
  }),
}));

const SAVE_ID = "save-mindestkader";

function buildInjuryHistory(count: number, teamId: string, seasonId: string): PlayerInjuryHistoryRecord[] {
  return Array.from({ length: count }, (_, index) => ({
    eventId: `inj-${teamId}-${index}`,
    seasonId,
    matchdayId: `matchday-${(index % 10) + 1}`,
    teamId,
    fatigueBefore: 70,
    riskPercent: 15,
    unavailableUntil: null,
    matchdaysMissed: 1,
    injuryRecoveryPct: 50,
    timestamp: new Date().toISOString(),
  }));
}

function buildGameState(input: {
  teams: Team[];
  teamIdentities: TeamIdentity[];
  players: Player[];
  rosters: RosterEntry[];
  teamControlSettings?: GameState["seasonState"]["teamControlSettings"];
  stempel?: { seasonId: string; wechsel: Array<{ ab: string | null; format: "alt" | "neu" }> } | null;
  /** Spieler, die zu einem Auslandsklub der Schatten-Welt gehoeren (nicht vereinslos). */
  schattenIds?: string[];
}): GameState {
  return {
    ...(input.schattenIds ? { schattenWelt: { teams: [{ k: "AUR", liga: 1, spieler: input.schattenIds.map((p) => ({ p })) }] } } : {}),
    season: { id: "season-2", name: "Season 2", year: 2027, currentMatchday: 1, matchdayIds: ["matchday-1"] },
    gamePhase: "season_end_management",
    seasonState: {
      seasonId: "season-2",
      kiMindestkader: input.stempel === undefined ? { seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] } : input.stempel,
      disciplineSchedule: [
        { seasonId: "season-2", matchdayId: "matchday-1", discipline1: { playerCount: 6 }, discipline2: { playerCount: 5 } },
        { seasonId: "season-2", matchdayId: "matchday-2", discipline1: { playerCount: 3 }, discipline2: { playerCount: 4 } },
      ],
      schedule: [],
      standings: Object.fromEntries(input.teams.map((team) => [team.teamId, { points: 0 }])),
      seasonSnapshots: [{ seasonId: "season-1", finalStandings: [] }],
      teamControlSettings: input.teamControlSettings,
    },
    matchdayState: { matchdayId: "matchday-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: input.teams,
    teamIdentities: input.teamIdentities,
    players: input.players,
    disciplines: [],
    rosters: input.rosters,
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    mappingReport: {
      mappingSource: "",
      teamSource: "",
      generatedAt: "",
      processedMappingRows: 0,
      importedPlayerCount: 0,
      matchedRosterCount: 0,
      teamCount: input.teams.length,
      unmappedPlayers: [],
      teamsWithoutPlayers: [],
      mappingRowsWithoutPlayerMatch: [],
      duplicateMappedPlayers: [],
      unknownTeamCodes: [],
      duplicateTeamCodes: [],
      warnings: [],
    },
  } as unknown as GameState;
}


function kader(teamId: string, anzahl: number) {
  const players: Player[] = Array.from({ length: anzahl }, (_, index) =>
    makePlayer({
      id: `${teamId}-r-${index}`,
      name: `${teamId} R ${index}`,
      marketValue: 40,
      displayMarketValue: 40,
      salaryDemand: 3,
      displaySalary: 3,
    }),
  );
  const rosters: RosterEntry[] = players.map((player, index) =>
    makeRosterEntry({ id: `${teamId}-e-${index}`, teamId, playerId: player.id, salary: 3, upkeep: 3, contractLength: 3 }),
  );
  return { players, rosters };
}

function freie(prefix: string, werte: number[]): Player[] {
  return werte.map((marketValue, index) =>
    makePlayer({
      id: `${prefix}-fa-${index}`,
      name: `${prefix} FA ${index}`,
      marketValue,
      displayMarketValue: marketValue,
      salaryDemand: Math.max(1, Math.round(marketValue * 0.2)),
      displaySalary: Math.max(1, Math.round(marketValue * 0.2)),
    }),
  );
}

function aufbau(teamId: string, anzahl: number, cash: number, frei: number[], extra: Partial<Parameters<typeof buildGameState>[0]> = {}) {
  const { players, rosters } = kader(teamId, anzahl);
  const team = makeTeam({ teamId, cash, rosterLimit: 14, humanControlled: false });
  const identity = makeTeamIdentity({ teamId, playerMin: 8, playerOpt: 10 });
  persistenceState.save = {
    saveId: SAVE_ID,
    gameState: buildGameState({ teams: [team], teamIdentities: [identity], players: [...players, ...freie(teamId, frei)], rosters, ...extra }),
  };
}

describe("ai mindestkader service (Spitzenbedarf + 2)", { timeout: 20000 }, () => {
  beforeEach(() => {
    persistenceState.save = null;
  });

  it("Ziel ist der groesste Spieltag (6+5=11) plus 2, hoechstens das Kadermaximum", async () => {
    aufbau("T-1", 11, 400, []);
    const { resolveMindestkaderZiel } = await import("@/lib/ai/ai-mindestkader-service");
    expect(resolveMindestkaderZiel(persistenceState.save!.gameState, "T-1")).toBe(13);
  });

  it("kauft bei 11 Spielern zwei Ersatzspieler zum echten Marktpreis, den teuersten bezahlbaren unter der Obergrenze", async () => {
    aufbau("T-1", 11, 400, [6, 9, 12, 90]);
    const { applyAiMindestkader } = await import("@/lib/ai/ai-mindestkader-service");
    const summary = applyAiMindestkader({ saveId: SAVE_ID, seasonId: "season-2", aiTeamIds: ["T-1"] });
    expect(summary.playersBoughtTotal).toBe(2);
    expect(summary.teams[0]?.boughtPlayerIds.sort()).toEqual(["T-1-fa-1", "T-1-fa-2"].sort());
    const nach = persistenceState.save!.gameState;
    expect(nach.rosters.filter((entry) => entry.teamId === "T-1")).toHaveLength(13);
    expect(nach.teams[0]?.cash).toBe(400 - 21);
    expect(nach.rosters.some((entry) => entry.playerId === "T-1-fa-3")).toBe(false);
  });

  it("ein Auslandsspieler als teuerster Kandidat beendet den Lauf nicht: der naechste Kandidat wird gekauft (22.12.)", async () => {
    aufbau("T-6", 11, 400, [6, 9, 12], { schattenIds: ["T-6-fa-2"] });
    const { applyAiMindestkader } = await import("@/lib/ai/ai-mindestkader-service");
    const summary = applyAiMindestkader({ saveId: SAVE_ID, seasonId: "season-2", aiTeamIds: ["T-6"] });
    expect(summary.playersBoughtTotal).toBe(2);
    expect(summary.teams[0]?.boughtPlayerIds.sort()).toEqual(["T-6-fa-0", "T-6-fa-1"].sort());
    expect(persistenceState.save!.gameState.rosters.some((entry) => entry.playerId === "T-6-fa-2")).toBe(false);
  });

  it("laesst ein Team mit genug Ersatz in Ruhe", async () => {
    aufbau("T-2", 13, 400, [6, 9]);
    const { applyAiMindestkader } = await import("@/lib/ai/ai-mindestkader-service");
    const summary = applyAiMindestkader({ saveId: SAVE_ID, seasonId: "season-2", aiTeamIds: ["T-2"] });
    expect(summary.playersBoughtTotal).toBe(0);
    expect(persistenceState.save!.gameState.teams[0]?.cash).toBe(400);
  });

  it("ein armes Team bleibt duenn (Budget haelt) und meldet es", async () => {
    aufbau("T-3", 11, 10, [6, 9]);
    const { applyAiMindestkader } = await import("@/lib/ai/ai-mindestkader-service");
    const summary = applyAiMindestkader({ saveId: SAVE_ID, seasonId: "season-2", aiTeamIds: ["T-3"] });
    // 50 % der Kasse (5 C): kein Kandidat darunter, nichts wird gekauft.
    expect(summary.playersBoughtTotal).toBe(0);
    expect(summary.warnings.join(" ")).toContain("mindestkader:T-3:unter_ziel:11/13");
    expect(persistenceState.save!.gameState.teams[0]?.cash).toBe(10);
  });

  it("kauft nie fuer ein Team, das nicht von der KI gefuehrt wird", async () => {
    aufbau("T-4", 11, 400, [6, 9], {
      teamControlSettings: { "T-4": { controlMode: "manual" } } as never,
    });
    const { applyAiMindestkader } = await import("@/lib/ai/ai-mindestkader-service");
    const summary = applyAiMindestkader({ saveId: SAVE_ID, seasonId: "season-2", aiTeamIds: ["T-4"] });
    expect(summary.playersBoughtTotal).toBe(0);
  });

  it("Rueckweg: mit Stempel alt oder ohne Stempel passiert nichts", async () => {
    aufbau("T-5", 11, 400, [6, 9], { stempel: { seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }] } });
    const { applyAiMindestkader } = await import("@/lib/ai/ai-mindestkader-service");
    const summary = applyAiMindestkader({ saveId: SAVE_ID, seasonId: "season-2", aiTeamIds: ["T-5"] });
    expect(summary.playersBoughtTotal).toBe(0);
    expect(persistenceState.save!.gameState.rosters.filter((entry) => entry.teamId === "T-5")).toHaveLength(11);
  });
});
