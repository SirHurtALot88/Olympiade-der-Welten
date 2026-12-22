/**
 * W1 (Rundgang 3, 22.12.): Markt, Kopfzeile und Finanzen nannten verschiedenes Gehaltsgeld („7,1 frei“ und „3,1 darueber“ zugleich),
 * und nach einem kleinen Kauf fiel das „Budget“ um den Zuschlag fuer den Pflichtplatz. Alle Anzeigen lesen jetzt `gehaltsgeld.ts`,
 * und `frei` ist genau das, was die Kaufsperre zulaesst. Geprueft vor und nach einem Kauf.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/finance/sponsor-erwartung", async (orig) => {
  const mod = await orig<typeof import("@/lib/finance/sponsor-erwartung")>();
  return { ...mod, erwarteterSponsorFuerKaufplanung: () => 40, erwarteterSponsorFuerPlanung: () => 40 };
});

import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { gehaltFreizumachen, gehaltsgeldAusStand, gehaltsgeldFuer } from "@/lib/finance/gehaltsgeld";
import { berechneVorstandBudgetStand, kaufRahmen, pflichtKaderFuer, pruefeKaufGegenRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { baueKopfKennzahlen } from "@/lib/foundation/kopf-kennzahlen";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team: Team = { teamId: "K-1", shortCode: "K-1", name: "Team K", budget: 200, cash: 200, identityId: "K-1", humanControlled: true, rosterLimit: 16, logoPath: null } as Team;
const identity = { teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 14 } as TeamIdentity;
const spieler = (id: string, salaryDemand: number): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0 }) as unknown as Player;

function fixture(kaderGroesse: number, gehalt: number): GameState {
  const frei = Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`, 8));
  const kader = Array.from({ length: kaderGroesse }, (_, i) => spieler(`k-${i}`, gehalt));
  const rosters = kader.map((p, i) => ({ id: `r-${i}`, teamId: "K-1", playerId: p.id, contractLength: 2, salary: gehalt }) as unknown as RosterEntry);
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
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode: "manual", ownerId: "user_local" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team], teamIdentities: [identity], players: [...kader, ...frei], disciplines: [], rosters, contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

function kaufe(gs: GameState, gehalt: number): GameState {
  return { ...gs, rosters: [...gs.rosters, { id: "r-neu", teamId: "K-1", playerId: "frei-0", contractLength: 1, salary: gehalt } as unknown as RosterEntry] } as GameState;
}

/** Jede Anzeige gegen die Kaufsperre: dieselbe Zahl frei, dasselbe Budget, und die Sperre haelt genau an dieser Zahl. */
function pruefeAnzeigen(gs: GameState) {
  const rahmen = kaufRahmen(gs, "K-1");
  const gg = gehaltsgeldFuer(gs, "K-1");
  const kopf = baueKopfKennzahlen({ gameState: gs, teamId: "K-1", ovrVon: () => 60, mwVon: () => 20 });
  const markt = baueGeldFreigabe(gs, "K-1").daten;
  const finanzen = gehaltsgeldAusStand(berechneVorstandBudgetStand(gs, "K-1"), pflichtKaderFuer(gs));

  expect(finanzen).toEqual(gg);
  expect(markt.gehaltsgeld).toEqual(gg);
  expect(markt.gehalt.frei).toBeCloseTo(gg.frei, 2);
  if (gg.frei > 0.004) {
    expect(kopf.gehaltFrei).toBeCloseTo(gg.frei, 2);
    expect(kopf.gehaltUeber).toBeNull();
  } else {
    expect(kopf.gehaltUeber).toBe(gg.ueber > 0 ? gg.ueber : null);
  }
  expect(gg.ueber).toBeCloseTo(Math.max(0, gg.gebunden - gg.budget), 2);

  const kader = rahmen.stand.kaderpflicht.kaderIst;
  const sperre = (salary: number) => pruefeKaufGegenRahmen(rahmen, "K-1", { fee: 0, salary, rosterBefore: kader }).ok;
  expect(sperre(gg.frei)).toBe(true);
  // Unter dem Pflichtkader sperrt der Vorstand nichts, und genau das sagt die Anzeige.
  expect(sperre(gg.frei + 0.05)).toBe(gg.ohneSperre);
  return gg;
}

describe("Gehaltsgeld: alle Anzeigen aus der Kaufsperre", () => {
  it("unter dem Pflichtkader und ueber dem Budget, dann kleiner Kauf: Budget bleibt, nur der Zuschlag faellt weg", () => {
    const start = fixture(9, 6);
    expect(pflichtKaderFuer(start)).toBe(10);
    const vor = pruefeAnzeigen(start);
    expect(vor.ohneSperre).toBe(true);
    expect(vor.kaderZuschlag).toBeGreaterThan(0);
    expect(vor.ueber).toBeGreaterThan(0);
    expect(vor.erklaerung).toContain("9 von 10 Pflichtspielern");
    expect(vor.erklaerung).toContain("über dem Budget");

    const nach = pruefeAnzeigen(kaufe(start, 0.6));
    expect(nach.ohneSperre).toBe(false);
    expect(nach.budget).toBeCloseTo(vor.budget, 2);
    expect(nach.ueber).toBeCloseTo(vor.ueber + 0.6, 2);
    expect(nach.kaderZuschlag).toBe(0);
    expect(nach.frei).toBe(0);
    expect(nach.erklaerung).toContain("gibt er nichts dazu");
  });

  it("innerhalb des Budgets: frei ist Budget minus Gehaelter, vor und nach dem Kauf", () => {
    const start = fixture(11, 1);
    const vor = pruefeAnzeigen(start);
    expect(vor.ueber).toBe(0);
    expect(vor.frei).toBeGreaterThan(0);
    const nach = pruefeAnzeigen(kaufe(start, 0.6));
    expect(nach.ueber).toBe(0);
  });

  it("der genannte Fehlbetrag ist genau die Summe, die man freimachen muss", () => {
    // Kader 11 ueber dem Budget: frei ist bei 0 abgeschnitten, der Ueberhang fehlt zusaetzlich zum neuen Gehalt.
    const gs = kaufe(fixture(10, 6), 0.6);
    const gg = gehaltsgeldFuer(gs, "K-1");
    expect(gg.frei).toBe(0);
    expect(gg.ueber).toBeGreaterThan(0);
    for (const salary of [2, 6.4]) {
      const pruefung = baueGeldFreigabe(gs, "K-1").pruefe({ fee: 0, salary });
      const fehlt = pruefung.fehltGehalt;
      expect(fehlt).toBeGreaterThan(salary);
      expect(pruefung.text).toContain(`Du musst ${fehlt.toFixed(1).replace(".", ",")} C Gehalt freimachen`);
      const passtNach = (weniger: number) => {
        const rosters = gs.rosters.map((r, i) => (i === 0 ? { ...r, salary: r.salary - weniger } : r));
        return pruefeKaufGegenRahmen(kaufRahmen({ ...gs, rosters }, "K-1"), "K-1", { fee: 0, salary, rosterBefore: rosters.length }).ok;
      };
      expect(passtNach(fehlt)).toBe(true);
      expect(passtNach(fehlt - 0.05)).toBe(false);
      expect(gehaltFreizumachen(kaufRahmen(gs, "K-1").stand, pflichtKaderFuer(gs), salary)).toBe(fehlt);
    }
  });
});
