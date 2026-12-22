/**
 * Festes Draft-Budget (22.12.): pickt ein Mensch im Startdraft, bleiben Gehaltstopf, Ruecklage und Transfertopf auf dem Stand von vor dem ersten Pick.
 * Vorher rechnete der Vorstand das Zielgehalt aus den eigenen Picks hoch (Manager-Spiel: 54 -> 378 nach einem Pick, die Ruecklage sprang mit).
 */
import { describe, expect, it } from "vitest";

import { draftSperre } from "@/app/foundation/draft-modern/draft-format";
import type { GameState, Player, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { gehaltsgeldFuer } from "@/lib/finance/gehaltsgeld";
import { berechneVorstandBudgetStand, kaufRahmen, pruefeKaufGegenRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const TEAM = "K-1";
const team = { teamId: TEAM, shortCode: TEAM, name: "Team K", budget: 320, cash: 320, identityId: TEAM, humanControlled: true, rosterLimit: 16, logoPath: null } as Team;
const identity = { teamId: TEAM, playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 9, boardConfidence: 7, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 12 } as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0 }) as unknown as Player;

/** `picks` Spieler zu je 31,5 Gehalt im Kader; `art` ist die Draft-Art des Teams; `draft: "fertig"` beendet den Startdraft. */
function fixture(picks: number, art: "mensch" | "ki" = "mensch", draft: "laeuft" | "fertig" = "laeuft"): GameState {
  return {
    scenarioMeta: { gameMode: "manager" },
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      startVertrauen: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] },
      schedule: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], contractEvents: [], seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison("season-1"), toepfeS1: "neu" },
      ligaDraft: { seasonId: "season-1", status: draft, teams: { [TEAM]: { teamId: TEAM, art } }, verlauf: [] },
      teamControlSettings: { [TEAM]: { teamId: TEAM, controlMode: art === "ki" ? "ai" : "manual", ownerId: art === "ki" ? "ai" : "chris" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team], teamIdentities: [identity],
    players: Array.from({ length: 40 }, (_, i) => spieler(`p-${i}`)),
    disciplines: [],
    rosters: Array.from({ length: picks }, (_, i) => ({ id: `r-${i}`, teamId: TEAM, playerId: `p-${i}`, salary: 31.5 })),
    contracts: [], transferListings: [], transferHistory: [], playerMoraleState: [], logs: [], mappingReport: {},
  } as unknown as GameState;
}

describe("Festes Draft-Budget fuer Menschen", () => {
  const vorher = berechneVorstandBudgetStand(fixture(0), TEAM);

  it("Gehaltstopf, Ruecklage und Transfertopf springen durch keinen Pick; frei ist Topf minus Ausgaben", () => {
    expect(vorher.gehalt.gesamt).toBeGreaterThan(31.5);
    for (const n of [1, 3, 8]) {
      const s = berechneVorstandBudgetStand(fixture(n), TEAM);
      expect(s.gehalt.gesamt).toBeCloseTo(vorher.gehalt.gesamt, 2);
      expect(s.gehalt.frei).toBeCloseTo(Math.max(0, vorher.gehalt.gesamt - 31.5 * n), 2);
      expect(s.herleitung.ruecklageZiel).toBeCloseTo(vorher.herleitung.ruecklageZiel, 2);
      expect(s.investition.gesamt).toBeCloseTo(vorher.investition.gesamt, 2);
    }
  });

  it("Kopfzeile, Markt und Finanzen zeigen dieselbe feste Grenze, ohne schrumpfenden Zuschlag daneben", () => {
    const gg = gehaltsgeldFuer(fixture(1), TEAM);
    expect(gg.budget).toBeCloseTo(vorher.gehalt.gesamt, 2);
    expect(gg.frei).toBeCloseTo(vorher.gehalt.gesamt - 31.5, 2);
    expect(gg.kaderZuschlag).toBe(0);
    expect(gg.ueber).toBe(0);
    expect(gg.erklaerung).not.toContain("rechnet er neu");
  });

  it("auch Picks der anderen Teams (billigerer Restmarkt) aendern den Gehaltstopf nicht", () => {
    const g = fixture(0);
    g.players.forEach((p, i) => ((p as { salaryDemand: number }).salaryDemand = 20 - i * 0.4));
    const ohne = berechneVorstandBudgetStand({ ...g, players: [...g.players] }, TEAM);
    const fremd = Array.from({ length: 12 }, (_, i) => ({ id: `o-${i}`, teamId: "K-2", playerId: `p-${i}`, salary: 5 }));
    const mit = berechneVorstandBudgetStand({ ...g, players: [...g.players], rosters: fremd } as unknown as GameState, TEAM);
    expect(mit.gehalt.gesamt).toBeCloseTo(ohne.gehalt.gesamt, 2);
  });

  it("teure Abloesen heben den Transfertopf nicht an (kein Zuschlag je fehlendem Platz)", () => {
    const g = fixture(1);
    const teuer = { ...g, teams: [{ ...team, cash: 320 - 200 }], transferHistory: [{ id: "t-1", toTeamId: TEAM, fromTeamId: null, playerId: "p-0", fee: 200, seasonId: "season-1", transferType: "buy", matchdayId: "md-1" }] } as unknown as GameState;
    expect(berechneVorstandBudgetStand(teuer, TEAM).investition.gesamt).toBeCloseTo(vorher.investition.gesamt, 2);
  });

  it("die Sperre rechnet mit derselben Zahl: unter dem Pflichtkader bleibt jeder Pick moeglich, darueber nicht mehr", () => {
    const rahmen = kaufRahmen(fixture(1), TEAM);
    expect(rahmen.grenzeFuer(1, 0, 0).salary).toBeCloseTo(rahmen.gehaltFrei, 2);
    for (const n of [0, 1, rahmen.pflichtKader - 1]) {
      expect(pruefeKaufGegenRahmen(kaufRahmen(fixture(n), TEAM), TEAM, { fee: 1, salary: 31.5, rosterBefore: n }).ok).toBe(true);
    }
    const voll = kaufRahmen(fixture(rahmen.pflichtKader), TEAM);
    expect(pruefeKaufGegenRahmen(voll, TEAM, { fee: 1, salary: 31.5, rosterBefore: rahmen.pflichtKader }).reason).toBe("vorstand_gehaltsbudget_nicht_freigegeben");
  });

  it("KI-Teams und die Zeit nach dem Draft rechnen wie bisher (Zielgehalt aus dem eigenen Kader)", () => {
    for (const s of [berechneVorstandBudgetStand(fixture(1, "ki"), TEAM), berechneVorstandBudgetStand(fixture(1, "mensch", "fertig"), TEAM)]) {
      expect(s.gehalt.gesamt).toBeGreaterThan(vorher.gehalt.gesamt * 2);
    }
  });
});

describe("Pick-Sperre in der Anzeige", () => {
  const mein = { maxAbloese: 100, freigabeGehalt: 14.34, gehaltAusnahmeBisMw: 15, kasse: 147 };

  it("zeigt Ablöse- und Gehaltssperre wie der Kaufweg", () => {
    expect(draftSperre(mein, 101, 1)).toBe("abloese");
    expect(draftSperre(mein, 60, 33.5)).toBe("gehalt");
    expect(draftSperre(mein, 60, 14.34)).toBeNull();
    expect(draftSperre({ ...mein, freigabeGehalt: null }, 60, 33.5)).toBeNull();
  });

  it("Mindestkader-Ausnahme: ein billiger Vereinsloser bleibt pickbar, solange die Kasse Ablöse und Gehalt traegt", () => {
    expect(draftSperre(mein, 12, 20)).toBeNull();
    expect(draftSperre({ ...mein, kasse: 25 }, 12, 20)).toBe("gehalt");
    expect(draftSperre({ ...mein, gehaltAusnahmeBisMw: null }, 12, 20)).toBe("gehalt");
  });
});
