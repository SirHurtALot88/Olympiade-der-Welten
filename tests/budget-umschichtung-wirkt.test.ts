/**
 * Budget-Umschichtung wirkt (07.12.): Regler "Aufteilung" bewegt beide Toepfe 1:1, auch bei leerem Kader (Kaderpflicht-Boden steht VOR dem
 * Umschichten) und auch bei Ablehnung/Gegenangebot (Vorschlag + Umschichtung). Fixture wie budget-gespraech-23-11.
 * (alt: Budget-Gespraech (23.11.): zwei Toepfe und Vorstands-Quote ab Saison 1, Startvertrauen aus der Identitaet, gefuehrter Antrag,
 * Stempel, Tor vor dem Draft, Delegation. Fixture: Saison 1, zwei Menschen (H-1 selbst, H-2 delegiert) und ein KI-Team (K-1).
 */
import { describe, expect, it } from "vitest";

import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { BUDGET_VORSCHLAG, beurteileBudgetWahl, type BudgetWahl, unterschreibeBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (teamId: string, human: boolean, cash = 200): Team =>
  ({ teamId, shortCode: teamId, name: `Team ${teamId}`, budget: cash, cash, identityId: teamId, humanControlled: human, rosterLimit: 14, logoPath: null }) as Team;
const identity = (teamId: string, boardConfidence: number): TeamIdentity =>
  ({ teamId, playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11 }) as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0, potential: 0 }) as unknown as Player;

function fixture(opts: { stempel?: "neu" | "alt" | null; saison?: number } = {}): GameState {
  const saison = opts.saison ?? 1;
  const teams = [team("H-1", true), team("H-2", true), team("K-1", false)];
  const players = Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`));
  const stempel = opts.stempel === null ? undefined : { ...wirtschaftsRegelnFuerNeueSaison(`season-${saison}`), toepfeS1: opts.stempel ?? "neu" };
  return {
    season: { id: `season-${saison}`, name: `Season ${saison}`, year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: `season-${saison}`,
      // Das Fixture braucht das niedrige Identitaets-Vertrauen (H-2: 2,4); seit "alle starten mit 5" (#2487) gilt es nur mit dem Rueckweg.
      startVertrauen: { seasonId: `season-${saison}`, wechsel: [{ ab: null, format: "alt" }] },
      schedule: [],
      standings: {},
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      contractEvents: [],
      seasonSnapshots: [],
      wirtschaftsRegeln: stempel,
      teamControlSettings: {
        "H-1": { teamId: "H-1", controlMode: "manual", ownerId: "user_local", displayLabel: "Chris" },
        "H-2": { teamId: "H-2", controlMode: "manual", ownerId: "ramona_local", displayLabel: "Ramona", delegation: { stufe: "halbautomatik" } },
        "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" },
      },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams,
    teamIdentities: [identity("H-1", 7.4), identity("H-2", 2.4), identity("K-1", 9)],
    players,
    disciplines: [],
    rosters: [] as RosterEntry[],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: [],
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}


const wahl = (w: Partial<BudgetWahl>): BudgetWahl => ({ ...BUDGET_VORSCHLAG, ...w });

describe("Umschichtung wirkt sichtbar", () => {
  it("Zustimmung, leerer Kader Saison 1: +X ins Gehalt hebt Gehalt um X und senkt Transfer um X, -X umgekehrt", () => {
    const gs = fixture();
    const u0 = beurteileBudgetWahl(gs, "H-2", wahl({}));
    expect(u0.urteil).toBe("zustimmung");
    expect(u0.stand.kaderpflicht.aktiv).toBe(true);
    const grenze = u0.stand.umschichten.moeglichBis;
    const zurueck = -u0.stand.umschichten.moeglichVon;
    expect(grenze).toBeGreaterThan(2);
    expect(zurueck).toBeGreaterThan(2);
    const x = 2;
    const plus = beurteileBudgetWahl(gs, "H-2", wahl({ umschichtung: x })).stand;
    const minus = beurteileBudgetWahl(gs, "H-2", wahl({ umschichtung: -x })).stand;
    expect(plus.gehalt.gesamt).toBeCloseTo(u0.stand.gehalt.gesamt + x, 1);
    expect(plus.investition.gesamt).toBeCloseTo(u0.stand.investition.gesamt - x, 1);
    expect(minus.gehalt.gesamt).toBeCloseTo(u0.stand.gehalt.gesamt - x, 1);
    expect(minus.investition.gesamt).toBeCloseTo(u0.stand.investition.gesamt + x, 1);
    expect(plus.gehalt.frei).toBeCloseTo(u0.stand.gehalt.frei + x, 1);
  });

  it("die Grenzen bleiben: ueber der Grenze wird nicht mehr geschoben", () => {
    const gs = fixture();
    const u0 = beurteileBudgetWahl(gs, "H-2", wahl({}));
    const g = u0.stand.umschichten.moeglichBis;
    const beyond = beurteileBudgetWahl(gs, "H-2", wahl({ umschichtung: g + 50 }));
    expect(beyond.stand.umschichten.aktuell).toBeLessThanOrEqual(g + 1e-6);
    expect(beyond.stand.gehalt.gesamt).toBeGreaterThanOrEqual(0);
    expect(beyond.stand.investition.gesamt).toBeGreaterThanOrEqual(0);
  });

  it("Ablehnung: die Umschichtung wirkt trotzdem auf den gezeigten Stand, das Urteil bleibt gleich", () => {
    const gs = fixture();
    const hart = wahl({ ambition: "alles" });
    const base = beurteileBudgetWahl(gs, "H-2", { ...hart, umschichtung: 0 });
    expect(base.urteil).not.toBe("zustimmung");
    const mit = beurteileBudgetWahl(gs, "H-2", { ...hart, umschichtung: 2 });
    expect(mit.urteil).toBe(base.urteil);
    expect(mit.preis).toBe(base.preis);
    expect(mit.gewicht).toBe(base.gewicht);
    expect(mit.wirksam.umschichtung).toBe(2);
    expect(mit.wirksam.ambition).toBe("ziel");
    expect(mit.stand.gehalt.gesamt).toBeCloseTo(base.stand.gehalt.gesamt + 2, 1);
    expect(mit.stand.investition.gesamt).toBeCloseTo(base.stand.investition.gesamt - 2, 1);
  });

  it("Gegenangebot/Ablehnung: Umschichtung wird auf die Grenze geklemmt und der Vorschlag mit ihr unterschrieben", () => {
    const gs = fixture();
    const u = beurteileBudgetWahl(gs, "H-2", wahl({ ambition: "alles", umschichtung: 9999 }));
    expect(u.urteil).not.toBe("zustimmung");
    expect(u.wirksam.umschichtung).toBeCloseTo(u.standVorschlag.umschichten.moeglichBis, 5);
    const r = unterschreibeBudgetVereinbarung(gs, "H-2", u.wirksam, "ramona_local");
    expect(r.ok).toBe(true);
    const nachher = berechneVorstandBudgetStand(r.gameState, "H-2");
    expect(nachher.umschichten.aktuell).toBeCloseTo(u.stand.umschichten.aktuell, 5);
  });
});
