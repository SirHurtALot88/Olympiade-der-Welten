/**
 * ABGANGS_REGELN (22.12.): vier Entscheidungen aus der Gegenpruefung Transfers/Verhandlungen.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState, LoanRecord, StandingRecord, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { applyInsolvencyBackstop } from "@/lib/finance/loan-service";
import { buildKasseMinusMeldung } from "@/lib/foundation/inbox-neue-meldungen";
import { abfindungFuer } from "@/lib/market/abgabe-aufloesung";
import { stempleAbgangsRegelnNeuesSpiel } from "@/lib/resolve/abgangs-regeln";

const ENV = ["OLY_ABGANGS_REGELN", "NEXT_PUBLIC_OLY_ABGANGS_REGELN"] as const;
beforeEach(() => {
  for (const n of ENV) delete process.env[n];
});
afterEach(() => {
  for (const n of ENV) delete process.env[n];
});

function createTeam(partial?: Partial<Team>): Team {
  return {
    teamId: partial?.teamId ?? "A-A",
    shortCode: partial?.shortCode ?? "A-A",
    name: partial?.name ?? "Armageddon Aftermath",
    budget: partial?.budget ?? 100,
    cash: partial?.cash ?? 50,
    identityId: partial?.identityId ?? partial?.teamId ?? "A-A",
    humanControlled: partial?.humanControlled ?? true,
    rosterLimit: partial?.rosterLimit ?? 12,
    logoPath: partial?.logoPath ?? null,
  };
}

function createIdentity(teamId: string, partial?: Partial<TeamIdentity>): TeamIdentity {
  return {
    teamId,
    playerType: null,
    pow: 8,
    spe: 7,
    men: 5,
    soc: 3,
    ambition: 8,
    finances: partial?.finances ?? 5,
    boardConfidence: 7,
    harmony: 5,
    manners: 5,
    popularity: 5,
    cooperation: 5,
    playerMin: 7,
    playerOpt: 10,
  };
}

function createGameState(input?: {
  teams?: Team[];
  teamIdentities?: TeamIdentity[];
  loans?: LoanRecord[];
  loanApplyLogs?: GameState["seasonState"]["loanApplyLogs"];
  standings?: Record<string, StandingRecord>;
  sponsorPayoutLogs?: GameState["seasonState"]["sponsorPayoutLogs"];
  seasonId?: string;
}): GameState {
  const teams = input?.teams ?? [createTeam()];
  const seasonId = input?.seasonId ?? "season-3";
  return {
    season: {
      id: seasonId,
      name: "Season 3",
      year: 2028,
      currentMatchday: 1,
      matchdayIds: ["matchday-1"],
    },
    seasonState: {
      seasonId,
      schedule: [],
      standings: input?.standings ?? Object.fromEntries(teams.map((team) => [team.teamId, { points: 0 }])),
      loans: input?.loans ?? [],
      loanApplyLogs: input?.loanApplyLogs ?? [],
      sponsorPayoutLogs: input?.sponsorPayoutLogs ?? [],
    },
    matchdayState: {
      matchdayId: "matchday-1",
      status: "planning",
      pendingTeamIds: [],
      resolvedFixtureIds: [],
    },
    teams,
    teamIdentities: input?.teamIdentities ?? teams.map((team) => createIdentity(team.teamId)),
    players: [],
    disciplines: [],
    rosters: [],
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
}

const neu = (gs: GameState): GameState =>
  stempleAbgangsRegelnNeuesSpiel({ ...gs, scenarioMeta: { gameMode: "battle" } as GameState["scenarioMeta"] });

const eintrag = (rest: Record<string, unknown>) => ({ teamId: "T1", contractLength: 1, salary: 10, contractShape: "balanced", ...rest }) as never;

/** Saison mit Gehalt je Spieltag, 10 Spieltage, davon `gebucht` schon bezahlt. */
function saison(gebucht: number) {
  const id = "season-1";
  return {
    season: { id, matchdayIds: Array.from({ length: 10 }, (_, i) => `${id}-md-${i + 1}`) },
    seasonState: {
      seasonId: id,
      finanzenJeSpieltag: { seasonId: id, version: "v1" },
      spieltagFinanzen: Array.from({ length: gebucht }, (_, i) => ({ seasonId: id, teamId: "T1", matchdayId: `${id}-md-${i + 1}`, matchdayIndex: i + 1, gehalt: -1, cashDelta: -1 })),
    },
  } as unknown as GameState;
}

describe("Abfindung", () => {
  it("vom laufenden Jahr zaehlt nur das noch nicht gezahlte Gehalt, Folgejahre voll", () => {
    const ein = eintrag({ yearlySalarySchedule: [{ salary: 10 }] });
    const drei = eintrag({ contractLength: 3, yearlySalarySchedule: [{ salary: 10 }, { salary: 10 }, { salary: 10 }] });
    // nach 6 von 10 Spieltagen sind noch 4 C dieser Saison offen: halbe Abfindung = 2
    expect(abfindungFuer(neu(saison(6)), ein)).toBe(2);
    expect(abfindungFuer(neu(saison(6)), drei)).toBe(12);
    // alte Spiele: das laufende Jahr zaehlt voll
    expect(abfindungFuer(saison(6), ein)).toBe(5);
    expect(abfindungFuer(saison(6), drei)).toBe(15);
  });

  it("ein ausgelaufener Vertrag kostet nichts, alte Spiele behalten die Untergrenze", () => {
    const aus = eintrag({ contractLength: 0, yearlySalarySchedule: [] });
    expect(abfindungFuer(neu(saison(10)), aus)).toBe(0);
    expect(abfindungFuer(saison(10), aus)).toBe(2.5);
  });
});

describe("Notkredit", () => {
  const spielstand = (kontrolle: Record<string, unknown>) => {
    const gs = createGameState({
      teams: [createTeam({ teamId: "A-A", cash: -7, humanControlled: true }), createTeam({ teamId: "B-B", cash: -3, humanControlled: false })],
    });
    return {
      ...gs,
      seasonState: {
        ...gs.seasonState,
        teamControlSettings: {
          "A-A": { teamId: "A-A", controlMode: "manual", ownerId: "user_local", ...kontrolle },
          "B-B": { teamId: "B-B", controlMode: "ai", ownerId: "ai" },
        },
      },
    } as GameState;
  };

  it("nur KI-Teams bekommen ihn, der Mensch bekommt die Meldung mit dem Weg zum Kredit", () => {
    const gs = neu(spielstand({}));
    const result = applyInsolvencyBackstop({ gameState: gs, saveId: "s" });
    expect(result.emergencyLoans).toEqual([{ teamId: "B-B", principal: 3 }]);
    expect(result.gameState.teams.find((t) => t.teamId === "A-A")?.cash).toBe(-7);
    const meldungen = buildKasseMinusMeldung({ gameState: gs, saveId: "s", team: gs.teams[0]!, controlMode: "manual" } as never);
    expect(meldungen).toHaveLength(1);
    expect(meldungen[0]).toMatchObject({ targetView: "credits", ctaLabel: "Kredit aufnehmen" });
    expect(meldungen[0]?.description).toContain("7,0 C");
  });

  it("an die KI delegiert: Kredit wie ein KI-Team, keine Meldung", () => {
    const gs = neu(spielstand({ delegation: { stufe: "voll_ki" } }));
    expect(applyInsolvencyBackstop({ gameState: gs, saveId: "s" }).emergencyLoans.map((k) => k.teamId)).toEqual(["A-A", "B-B"]);
    expect(buildKasseMinusMeldung({ gameState: gs, saveId: "s", team: gs.teams[0]!, controlMode: "manual" } as never)).toEqual([]);
  });

  it("alte Spiele: Notkredit fuer alle, keine Meldung", () => {
    const gs = spielstand({});
    expect(applyInsolvencyBackstop({ gameState: gs, saveId: "s" }).emergencyLoans.map((k) => k.teamId)).toEqual(["A-A", "B-B"]);
    expect(buildKasseMinusMeldung({ gameState: gs, saveId: "s", team: gs.teams[0]!, controlMode: "manual" } as never)).toEqual([]);
  });
});
