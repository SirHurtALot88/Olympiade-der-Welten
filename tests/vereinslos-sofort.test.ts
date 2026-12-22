import { beforeEach, describe, expect, it, vi } from "vitest";

// Preis und Buchung wie heute im neuen Spiel (ablösefrei) sind hier nicht das Thema; die Kauftests rechnen mit dem Marktwert.
process.env.OLY_VEREINSLOS_ABLOESE = "alt";

import { fuehreKiVereinslosSofortAus, spieltagsWuerfel } from "@/lib/ai/ai-vereinslos-sofort-service";
import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { getPlayerAvailabilityView, istEinsetzbar } from "@/lib/fatigue/fatigue-injury-service";
import { gehaltAmSpieltag, nieFaelligeGehaltRaten, ungebuchtesGehalt } from "@/lib/finance/finanzen-je-spieltag";
import { vereinslosSofortLage, spielberechtigungFuerNeuzugang } from "@/lib/market/vereinslos-sofort-kauf";
import { stempleVereinslosSofortNeuesSpiel } from "@/lib/resolve/vereinslos-sofort";

const zustand = { save: null as null | { saveId: string; gameState: GameState } };

vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => ({
    bootstrapSingleplayerSave: () => ({ save: zustand.save, createdFromSeed: false }),
    getActiveSave: () => zustand.save,
    getSaveById: (saveId: string) => (zustand.save?.saveId === saveId ? zustand.save : null),
    saveSingleplayerState: (saveId: string, naechster: GameState) => {
      if (zustand.save?.saveId === saveId) zustand.save = { ...zustand.save, gameState: naechster };
      return zustand.save;
    },
  }),
}));

function spieler(id: string, marktwert = 10, gehalt = 2): Player {
  return {
    id,
    name: id,
    rating: 50,
    marketValue: marktwert,
    salaryDemand: gehalt,
    displayMarketValue: marktwert,
    displaySalary: gehalt,
    className: "Berserker",
    race: "Human",
    alignment: "N",
    gender: "f",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 10, spe: 10, men: 10, soc: 10 },
    preferredDisciplineIds: [],
    disciplineRatings: { d1: 10, d2: 10 },
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    fatigue: 0,
    form: 0,
    potential: 0,
  } as unknown as Player;
}

function eintrag(playerId: string): RosterEntry {
  return { id: `r-${playerId}`, teamId: "A-A", playerId, contractLength: 3, salary: 2, upkeep: 2, purchasePrice: 10, currentValue: 10, joinedSeasonId: "season-1" } as RosterEntry;
}

/** Saison 1 (8 Spieltage, Mitte nach 4), Spieltag 3 läuft bzw. ist gewertet, Kauffenster zu. */
function stand(opts: { gewertet?: boolean; spieltag?: number; verletzte?: string[]; ki?: boolean; regel?: boolean } = {}): GameState {
  const spieltag = opts.spieltag ?? 3;
  const team = { teamId: "A-A", shortCode: "A-A", name: "A-A", budget: 175, cash: 175, identityId: "A-A", humanControlled: !opts.ki, rosterLimit: 14 } as unknown as Team;
  const kader = ["p1", "p2"].map((id) => spieler(id));
  const basis = {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: spieltag, matchdayIds: ["md-1", "md-2", "md-3", "md-4", "md-5", "md-6", "md-7", "md-8"] },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: { "A-A": { points: 0 } },
      teamControlSettings: { "A-A": { teamId: "A-A", controlMode: opts.ki ? "ai" : "manual", ownerId: opts.ki ? "ai" : "user_local" } },
      playerAvailabilityState: (opts.verletzte ?? []).map((playerId) => ({
        playerId,
        teamId: "A-A",
        fatigue: 0,
        injuryStatus: "injured",
        injuredAtSeasonId: "season-1",
        injuredAtMatchdayId: "md-2",
        injuryUntilMatchday: "md-3",
      })),
      disciplineSchedule: [
        {
          seasonId: "season-1",
          matchdayId: `md-${spieltag}`,
          matchdayIndex: spieltag,
          matchdayLabel: `Spieltag ${spieltag}`,
          discipline1: { disciplineId: "d1", displayName: "D1", order: 1, playerCount: 1, category: "power" },
          discipline2: { disciplineId: "d2", displayName: "D2", order: 2, playerCount: 1, category: "speed" },
          sourceStatus: "season_seed",
          sourceNote: null,
        },
      ],
    },
    matchdayState: { matchdayId: `md-${spieltag}`, status: opts.gewertet ? "resolved" : "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team],
    teamIdentities: [],
    players: [...kader, spieler("fa-1"), spieler("fa-2", 8, 1.5)],
    disciplines: [],
    rosters: [eintrag("p1"), eintrag("p2")],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    mappingReport: { mappingSource: "", teamSource: "", generatedAt: "", processedMappingRows: 0, importedPlayerCount: 0, matchedRosterCount: 0, teamCount: 1, unmappedPlayers: [], teamsWithoutPlayers: [], mappingRowsWithoutPlayerMatch: [], duplicateMappedPlayers: [], unknownTeamCodes: [], duplicateTeamCodes: [], warnings: [] },
  } as unknown as GameState;
  return opts.regel === false ? basis : stempleVereinslosSofortNeuesSpiel(basis);
}

const speichere = (gameState: GameState) => {
  zustand.save = { saveId: "s", gameState };
};
const kauf = { saveId: "s", seasonId: "season-1", teamId: "A-A", playerId: "fa-1" };

beforeEach(() => {
  delete process.env.OLY_VEREINSLOS_SOFORT;
  zustand.save = null;
});

describe("vereinslos-sofort: wann geht „sofort“", () => {
  it("vor dem Spieltag sofort, nach der Wertung ab dem nächsten, nach dem letzten gar nicht", () => {
    expect(vereinslosSofortLage(stand(), "fa-1")).toEqual({ moeglich: true, abSpieltag: null });
    expect(vereinslosSofortLage(stand({ gewertet: true }), "fa-1")).toEqual({ moeglich: true, abSpieltag: 4 });
    expect(vereinslosSofortLage(stand({ gewertet: true, spieltag: 8 }), "fa-1").moeglich).toBe(false);
  });

  it("eine gesperrte Aufstellung lässt den Spieltag feststehen", () => {
    const gs = stand();
    const mitEntwurf = { ...gs, seasonState: { ...gs.seasonState, lineupDrafts: [{ seasonId: "season-1", matchdayId: "md-3", teamId: "B-B", status: "locked", entries: [] }] } } as unknown as GameState;
    expect(vereinslosSofortLage(mitEntwurf, "fa-1")).toEqual({ moeglich: true, abSpieltag: 4 });
  });

  it("nie für Spieler im Kader, ohne Regel, am Saisonende oder im offenen Fenster", () => {
    expect(vereinslosSofortLage(stand(), "p1").moeglich).toBe(false);
    expect(vereinslosSofortLage(stand({ regel: false }), "fa-1").moeglich).toBe(false);
    expect(vereinslosSofortLage({ ...stand(), gamePhase: "season_end_management" }, "fa-1").moeglich).toBe(false);
    expect(vereinslosSofortLage(stand({ spieltag: 1 }), "fa-1").moeglich).toBe(false);
  });
});

describe("vereinslos-sofort: Kaufweg", () => {
  it("ohne „sofort“ bleibt das Fenster zu, mit „sofort“ unterschreibt er", async () => {
    const { previewLocalTransfermarktBuy, executeLocalTransfermarktBuy } = await import("@/lib/market/transfermarkt-local-service");
    speichere(stand());
    expect(previewLocalTransfermarktBuy(kauf).canBuy).toBe(false);
    const ergebnis = executeLocalTransfermarktBuy({ ...kauf, sofort: true });
    expect(ergebnis.blockingReasons).toEqual([]);
    expect(ergebnis.transferCreated).toBe(true);
    const neu = zustand.save!.gameState.rosters.find((r) => r.playerId === "fa-1")!;
    expect(neu.spielberechtigtAb).toBeUndefined();
    expect(istEinsetzbar(zustand.save!.gameState, "fa-1", "A-A", "md-3")).toBe(true);
  });

  it("nach der Wertung: erst ab dem nächsten Spieltag einsetzbar und bezahlt", async () => {
    const { executeLocalTransfermarktBuy } = await import("@/lib/market/transfermarkt-local-service");
    speichere(stand({ gewertet: true }));
    expect(executeLocalTransfermarktBuy({ ...kauf, sofort: true }).transferCreated).toBe(true);
    const state = zustand.save!.gameState;
    const neu = state.rosters.find((r) => r.playerId === "fa-1")!;
    expect(neu.spielberechtigtAb).toEqual({ seasonId: "season-1", matchdayIndex: 4 });
    expect(getPlayerAvailabilityView(state, "fa-1", "A-A", "md-3").gesperrt).toEqual({ grund: "neuzugang" });
    expect(istEinsetzbar(state, "fa-1", "A-A", "md-3")).toBe(false);
    expect(istEinsetzbar(state, "fa-1", "A-A", "md-4")).toBe(true);
    expect(gehaltAmSpieltag(neu, "season-1", 2, 3)).toBe(0);
    expect(gehaltAmSpieltag(neu, "season-1", 2, 4)).toBe(2);
    expect(gehaltAmSpieltag(neu, "season-2", 2, 1)).toBe(2);
    // Vorschau und Finanzseite ziehen die nie fälligen Raten ab: Spieltage 1 bis 3 zahlt der Klub für ihn nicht.
    const ohne = { ...state, rosters: state.rosters.filter((r) => r.playerId !== "fa-1") };
    expect(nieFaelligeGehaltRaten(state, "A-A", 0, 8)).toBeCloseTo(neu.salary! * 3, 6);
    expect(ungebuchtesGehalt(state, "A-A") - ungebuchtesGehalt(ohne, "A-A")).toBeCloseTo((neu.salary! * 5) / 8, 1);
  });

  it("wer in dieser Saison aufgelöst oder verkauft wurde, kommt nicht sofort zurück", async () => {
    const { previewLocalTransfermarktBuy } = await import("@/lib/market/transfermarkt-local-service");
    const gs = stand();
    speichere({
      ...gs,
      transferHistory: [{ id: "h1", playerId: "fa-1", seasonId: "season-1", matchdayId: "md-2", transferType: "sell", fromTeamId: "A-A", toTeamId: null, fee: 0, happenedAt: "2026-12-22T00:00:00.000Z" }],
    } as unknown as GameState);
    const vorschau = previewLocalTransfermarktBuy({ ...kauf, sofort: true });
    expect(vorschau.canBuy).toBe(false);
    expect(vorschau.blockingReasons.join(" ")).toContain("player_sold_this_season_unavailable");
  });

  it("ohne Regel oder im offenen Fenster entsteht keine Sperre", () => {
    expect(spielberechtigungFuerNeuzugang(stand({ gewertet: true, regel: false }), "fa-1")).toEqual({});
  });
});

describe("vereinslos-sofort: die KI", () => {
  it("füllt bei Verletzungsnot mit Vertragslosen auf, höchstens zwei, und nur KI-Teams", () => {
    speichere(stand({ ki: true, verletzte: ["p1", "p2"] }));
    const kaeufe = fuehreKiVereinslosSofortAus({ saveId: "s" });
    expect(kaeufe.filter((k) => k.grund === "verletzungsnot").map((k) => k.playerId)).toEqual(["fa-2", "fa-1"]);

    speichere(stand({ verletzte: ["p1", "p2"] }));
    expect(fuehreKiVereinslosSofortAus({ saveId: "s" })).toEqual([]);
  });

  it("tut ohne Regel nichts, und der Würfel ist fest", () => {
    speichere(stand({ ki: true, verletzte: ["p1", "p2"], regel: false }));
    expect(fuehreKiVereinslosSofortAus({ saveId: "s" })).toEqual([]);
    expect(spieltagsWuerfel("season-1", "md-3")).toBe(spieltagsWuerfel("season-1", "md-3"));
    expect(spieltagsWuerfel("season-1", "md-3")).not.toBe(spieltagsWuerfel("season-1", "md-4"));
  });
});
