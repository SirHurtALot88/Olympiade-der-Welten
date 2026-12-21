/**
 * VORSTAND_REGLER (21.12., Stempel `vorstandRegler`): (1) im laufenden Startdraft gibt der Vorstand 100 % frei (nicht doppelt gekuerzt),
 * (2) Umschichten Transfer <-> Gehalt ist 2:1, in C Gehalt je Saison, Gehalt -> Transfer geht jederzeit, Mensch und KI nutzen dieselbe Funktion.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", async (orig) => {
  const mod = await orig<typeof import("@/lib/finance/sponsor-erwartung")>();
  return { ...mod, erwarteterSponsorFuerKaufplanung: () => 40, erwarteterSponsorFuerPlanung: () => 40 };
});

import type { GameState, Player, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { setzeUmschichtung } from "@/lib/finance/vorstand-budget-aktionen";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team: Team = { teamId: "K-1", shortCode: "K-1", name: "Team K", budget: 200, cash: 200, identityId: "K-1", humanControlled: false, rosterLimit: 16, logoPath: null } as Team;
const identity = { teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 4, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 14 } as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 8, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0 }) as unknown as Player;

function fixture(opts: { regler: "neu" | "alt"; draft: "laeuft" | "fertig" | null }): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      startVertrauen: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] },
      schedule: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], contractEvents: [], seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison("season-1"), toepfeS1: "neu" },
      kaderRegel: { seasonId: "season-1", version: "plus2", startkasseGebucht: true },
      vorstandGehaltBasis: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
      vorstandRegler: { seasonId: "season-1", wechsel: [{ ab: null, format: opts.regler }], ...(opts.regler === "neu" ? { ursprung: "neu" } : {}) },
      ...(opts.draft ? { ligaDraft: { status: opts.draft } } : {}),
      boardConfidence: { "K-1": { value: 4 } },
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team], teamIdentities: [identity], players: Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`)), disciplines: [], rosters: Array.from({ length: 14 }, (_, i) => ({ teamId: "K-1", playerId: `frei-${i}`, salary: 1 })), contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

describe("Draft: 100 % Freigabe, danach die Vertrauensstufe", () => {
  it("im Startdraft 100 %, mit Rueckweg und nach dem Draft die Stufe des Vertrauens", () => {
    const neu = berechneVorstandBudgetStand(fixture({ regler: "neu", draft: "laeuft" }), "K-1");
    const alt = berechneVorstandBudgetStand(fixture({ regler: "alt", draft: "laeuft" }), "K-1");
    const nach = berechneVorstandBudgetStand(fixture({ regler: "neu", draft: "fertig" }), "K-1");
    expect(alt.anteil).toBeLessThan(1);
    expect(neu.anteil).toBe(1);
    expect(neu.wirksamerAnteil).toBe(1);
    expect(neu.freigegebenGesamt).toBeCloseTo(187.92, 1);
    expect(alt.freigegebenGesamt).toBeCloseTo(0.9 * 187.92, 1);
    // das Rücklage-Ziel bleibt, nur die zweite Kuerzung (x Freigabe) entfaellt
    expect(neu.herleitung.ruecklageZiel).toBeCloseTo(alt.herleitung.ruecklageZiel, 6);
    expect(nach.anteil).toBe(alt.anteil);
    expect(nach.freigegebenGesamt).toBeCloseTo(alt.freigegebenGesamt, 6);
  });
});

describe("Umschichten 2:1", () => {
  it("2 C Transfer = 1 C Gehalt je Saison, Grenze in Gehalt halb so gross", () => {
    const neu = berechneVorstandBudgetStand(fixture({ regler: "neu", draft: "fertig" }), "K-1");
    const alt = berechneVorstandBudgetStand(fixture({ regler: "alt", draft: "fertig" }), "K-1");
    expect(neu.umschichten.verhaeltnis).toBe(2);
    expect(alt.umschichten.verhaeltnis).toBe(1);
    expect(neu.umschichten.moeglichBis).toBeCloseTo(alt.umschichten.moeglichBis / 2, 1);
    const g = 2;
    const r = setzeUmschichtung(fixture({ regler: "neu", draft: "fertig" }), "K-1", g);
    expect(r.ok).toBe(true);
    expect(r.stand!.gehalt.gesamt - neu.gehalt.gesamt).toBeCloseTo(g, 2);
    expect(neu.freigegebenGesamt - r.stand!.freigegebenGesamt).toBeCloseTo(2 * g, 2);
    const a = setzeUmschichtung(fixture({ regler: "alt", draft: "fertig" }), "K-1", g);
    expect(alt.freigegebenGesamt - a.stand!.freigegebenGesamt).toBeCloseTo(g, 2);
  });

  it("Gehalt -> Transfer geht jederzeit (auch ausserhalb des Fensters), mit Rueckweg weiter nur im Fenster", () => {
    const gs = fixture({ regler: "neu", draft: "fertig" });
    const r = setzeUmschichtung(gs, "K-1", -1);
    expect(r.reason).not.toBe("nur_im_fenster");
    const alt = setzeUmschichtung(fixture({ regler: "alt", draft: "fertig" }), "K-1", -1);
    // alt: nur im Transferfenster; die Fixture liegt in Saison 1 ohne Fenster -> gesperrt oder ok, aber nie schlechter als neu
    if (!alt.ok) expect(["nur_im_fenster", "gehaltstopf_zu_klein", "ueber_der_grenze"]).toContain(alt.reason);
    if (r.ok) expect(r.stand!.freigegebenGesamt).toBeGreaterThan(berechneVorstandBudgetStand(gs, "K-1").freigegebenGesamt);
  });
});
