/**
 * STARTDRAFT MIT EINER KASSE (01.01., Chris: „glaube das umschichten hat nicht geklappt“): der Transfertopf ist dort die Kasse, Umschichten gaebe keinen Coin frei.
 * Darum gesperrt, und die Ruecklage wird gezeigt.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", () => ({ erwarteterSponsorFuerPlanung: () => 80, erwarteterSponsorFuerKaufplanung: () => 110 }));

import type { GameState, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { verwerfeDraftUmschichtung } from "@/lib/finance/draft-gehalt-boden-einfrieren";
import { draftRuecklageSatz, draftRuecklageWarnung } from "@/lib/finance/draft-kassen-anzeige";
import { setzeUmschichtung } from "@/lib/finance/vorstand-budget-aktionen";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

function spielstand(umschichtung: number, draft: "laeuft" | "fertig" = "laeuft"): GameState {
  const seasonId = "season-1";
  const stempel = { seasonId, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId,
      schedule: [],
      standings: {},
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      contractEvents: [],
      seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison(seasonId), toepfeS1: "neu" },
      vorstandGehaltBasis: stempel,
      vorstandRegler: stempel,
      kiGeldNutzen: stempel,
      ligaDraft: { saisonId: seasonId, status: draft, verlauf: [], teams: {} },
      boardConfidence: { "H-1": { value: 7 } },
      teamControlSettings: { "H-1": { teamId: "H-1", controlMode: "manual", ownerId: "user_local", displayLabel: "Chris" } },
      vorstandBudget: { "H-1": { seasonId, umschichtung, ruecklageAngezapft: 0, vertrauensKosten: 0, alleAufEineKarte: null, protokoll: [] } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [{ teamId: "H-1", shortCode: "H-1", name: "Team", budget: 280, cash: 280, identityId: "H-1", humanControlled: true, rosterLimit: 14, logoPath: null } as Team],
    teamIdentities: [{ teamId: "H-1", pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11 } as TeamIdentity],
    players: [],
    disciplines: [],
    rosters: [],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: [],
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}

describe("Startdraft mit einer Kasse", () => {
  it("Umschichten ist gesperrt, eine gespeicherte Verschiebung wirkt nicht und faellt mit dem Draft-Ende weg", () => {
    const ohne = berechneVorstandBudgetStand(spielstand(0), "H-1");
    const mit = berechneVorstandBudgetStand(spielstand(-2.5), "H-1");
    expect(mit.umschichten.sperrGrund).toContain("Startdraft");
    expect(mit.umschichten.aktuell).toBeCloseTo(0, 5);
    expect(mit.umschichten.moeglichVon).toBeCloseTo(0, 5);
    expect(mit.umschichten.moeglichBis).toBeCloseTo(0, 5);
    expect(mit.gehalt.gesamt).toBeCloseTo(ohne.gehalt.gesamt, 5);
    const versuch = setzeUmschichtung(spielstand(0), "H-1", -1);
    expect(versuch.ok).toBe(false);
    expect(versuch.reason).toBe("im_startdraft_fest");
    expect(verwerfeDraftUmschichtung(spielstand(-2.5)).seasonState.vorstandBudget?.["H-1"]?.umschichtung).toBe(0);
  });

  it("nach dem Draft geht Umschichten wieder", () => {
    const stand = berechneVorstandBudgetStand(spielstand(0, "fertig"), "H-1");
    expect(stand.umschichten.sperrGrund).toBeUndefined();
    expect(stand.umschichten.moeglichBis).toBeGreaterThan(0);
  });

  it("warnt erst, wenn das Konto unter die Ruecklage faellt; bei Spanne nur als Moeglichkeit", () => {
    expect(draftRuecklageWarnung(40.7, 100, { von: 20, bis: 20 })).toBeNull();
    expect(draftRuecklageWarnung(40.7, 60, { von: 20, bis: 20 })).toBe("greift");
    expect(draftRuecklageWarnung(40.7, 60, { von: 15, bis: 25 })).toBe("moeglich");
    expect(draftRuecklageWarnung(0, 5, { von: 20, bis: 20 })).toBeNull();
    expect(draftRuecklageSatz("greift", 40.7, (v) => `${v} C`)).toContain("40.7 C");
  });
});
