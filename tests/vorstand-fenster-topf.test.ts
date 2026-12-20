/**
 * Vorstand-Fenster-Topf (20.12.): zur Saisonmitte gibt der Vorstand einen frischen Transfertopf frei (Quote x Kasse zu Fensterbeginn
 * minus Ruecklage plus Verkaufserloese des Fensters). Befund am Abbild: der Draft verbrauchte den Saisontopf, 21 von 40 Teams hatten 0 C frei.
 * Fixture: ein KI-Team in Saison 2 (Quote und Toepfe gelten ohnehin), 20 Spieltage, Kasse 30 C nach Draft-Kaeufen von 280 C.
 */
import { describe, expect, it } from "vitest";

import type { GameState, Player, Team, TeamIdentity, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand, fensterTopfAktiv } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (cash: number): Team =>
  ({ teamId: "K-1", shortCode: "K-1", name: "Team K-1", budget: cash, cash, identityId: "K-1", humanControlled: false, rosterLimit: 14, logoPath: null }) as Team;
const identity = (): TeamIdentity =>
  ({ teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 6, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11 }) as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0, potential: 0 }) as unknown as Player;
const kauf = (id: string, matchday: number, fee: number): TransferHistoryEntry =>
  ({ id, playerId: id, seasonId: "season-2", matchdayId: `matchday-${matchday}`, phase: "manual_transfer_window", source: "ai_roster_fill", seasonLabel: "S2", transferType: "buy", fromTeamId: null, toTeamId: "K-1", fee, salary: 5, marketValue: fee, remainingContractLength: 3, happenedAt: "2026-12-20T00:00:00Z" }) as TransferHistoryEntry;

function fixture(opts: { spieltag: number; fensterTopf?: "neu" | "alt"; mitte?: "neu" | "alt"; historie?: TransferHistoryEntry[]; cash?: number }): GameState {
  const ids = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
  const wechsel = (format: "neu" | "alt") => ({ seasonId: "season-2", wechsel: [{ ab: null, format }] });
  return {
    season: { id: "season-2", name: "Season 2", year: 2027, currentMatchday: opts.spieltag, matchdayIds: ids },
    seasonState: {
      seasonId: "season-2",
      schedule: [],
      standings: {},
      matchdayResults: ids.slice(0, opts.spieltag - 1).map((matchdayId) => ({ seasonId: "season-2", matchdayId })),
      disciplineResults: [],
      playerDisciplinePerformances: [],
      contractEvents: [],
      seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison("season-2"), toepfeS1: "neu" },
      boardConfidence: { "K-1": { value: 5 } },
      transferMitte: wechsel(opts.mitte ?? "neu"),
      vorstandFensterTopf: wechsel(opts.fensterTopf ?? "neu"),
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode: "ai", ownerId: "ai" } },
    },
    gamePhase: "season_active",
    matchdayState: { matchdayId: ids[opts.spieltag - 1], status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [team(opts.cash ?? 30)],
    teamIdentities: [identity()],
    players: Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`)),
    disciplines: [],
    rosters: Array.from({ length: 12 }, (_, i) => ({ teamId: "K-1", playerId: `kader-${i}`, salary: 5, contractLength: 3 })),
    contracts: [],
    transferListings: [],
    transferHistory: opts.historie ?? [kauf("draft-1", 1, 140), kauf("draft-2", 1, 140)],
    playerMoraleState: [],
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}

describe("Vorstand-Fenster-Topf", () => {
  it("nur im offenen Fenster zur Saisonmitte (Spieltag 11 steht an, nichts gewertet) und mit Stempel neu", () => {
    expect(fensterTopfAktiv(fixture({ spieltag: 11 }))).toBe(true);
    expect(fensterTopfAktiv(fixture({ spieltag: 5 }))).toBe(false);
    expect(fensterTopfAktiv(fixture({ spieltag: 12 }))).toBe(false);
    expect(fensterTopfAktiv(fixture({ spieltag: 11, fensterTopf: "alt" }))).toBe(false);
    expect(fensterTopfAktiv(fixture({ spieltag: 11, mitte: "alt" }))).toBe(false);
  });

  it("Draft-Kaeufe haben den Saisontopf geleert: ohne Fenster-Topf 0 C frei, zur Saisonmitte ein frischer Topf", () => {
    const alt = berechneVorstandBudgetStand(fixture({ spieltag: 11, fensterTopf: "alt" }), "K-1");
    const neu = berechneVorstandBudgetStand(fixture({ spieltag: 11 }), "K-1");
    expect(alt.nochFrei).toBeLessThan(0.05);
    expect(neu.nochFrei).toBeGreaterThan(5);
    expect(neu.nochFrei).toBeLessThanOrEqual(30);
    // Der Topf rechnet auf die Kasse zu Fensterbeginn, nicht auf die Anfangskasse der Saison (310 C).
    expect(neu.herleitung.anfangskasse).toBeCloseTo(30, 1);
    expect(neu.ausgegeben).toBe(0);
  });

  it("Kaeufe im Fenster zaehlen gegen den frischen Topf, Draft-Kaeufe nicht", () => {
    const ohne = berechneVorstandBudgetStand(fixture({ spieltag: 11 }), "K-1");
    const mit = berechneVorstandBudgetStand(fixture({ spieltag: 11, cash: 20, historie: [kauf("draft", 1, 280), kauf("fenster", 10, 10)] }), "K-1");
    expect(mit.ausgegeben).toBeCloseTo(10, 1);
    expect(mit.herleitung.anfangskasse).toBeCloseTo(30, 1);
    // Zehn C weniger Kasse und zehn C schon im Fenster ausgegeben: der Topf aus Fensterbeginn minus Ausgabe bleibt kleiner als ohne den Kauf.
    expect(mit.nochFrei).toBeLessThan(ohne.nochFrei);
  });

  it("ausserhalb des Fensters bleibt alles beim Alten (Saisontopf, keine Aenderung)", () => {
    const alt = berechneVorstandBudgetStand(fixture({ spieltag: 5, fensterTopf: "alt" }), "K-1");
    const neu = berechneVorstandBudgetStand(fixture({ spieltag: 5 }), "K-1");
    expect(neu.nochFrei).toBe(alt.nochFrei);
    expect(neu.freigegebenGesamt).toBe(alt.freigegebenGesamt);
    expect(neu.herleitung.anfangskasse).toBe(alt.herleitung.anfangskasse);
  });
});
