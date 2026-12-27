/**
 * Sommergeld (Chris 27.12.): nach der Saisonabrechnung gibt der Vorstand Ergebnis x Satz frei, ohne Ruecklage, nie mehr als die Kasse.
 * Fixture wie beim Fenster-Topf: ein Team in Saison 2 nach dem letzten Spieltag, Draft-Kaeufe haben den Saisontopf aufgebraucht.
 */
import { describe, expect, it } from "vitest";

import type { GameState, Player, Team, TeamIdentity, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { legeSommerGeldAn } from "@/lib/finance/sommer-geld";
import { sommerGeldTopfVon } from "@/lib/finance/sommer-geld-lesen";
import { berechneVorstandBudgetStand, kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (cash: number): Team =>
  ({ teamId: "K-1", shortCode: "K-1", name: "Team K-1", budget: cash, cash, identityId: "K-1", humanControlled: true, rosterLimit: 14, logoPath: null }) as Team;
const identity = (): TeamIdentity =>
  ({ teamId: "K-1", playerType: null, pow: 5, spe: 5, men: 5, soc: 5, ambition: 6, finances: 6, boardConfidence: 6, harmony: 5, manners: 5, popularity: 5, cooperation: 5, playerMin: 8, playerOpt: 11 }) as TeamIdentity;
const spieler = (id: string): Player =>
  ({ id, name: id, rating: 60, marketValue: 20, salaryDemand: 5, className: "Hero", race: "Human", disciplineRatings: { d1: 50 }, coreStats: { pow: 40, spe: 40, men: 40, soc: 40 }, fatigue: 0, form: 0, potential: 0 }) as unknown as Player;
const buchung = (id: string, art: "buy" | "sell", fee: number): TransferHistoryEntry =>
  ({ id, playerId: id, seasonId: "season-2", matchdayId: "matchday-20", phase: "manual_transfer_window", source: "manual_transfermarkt_buy", seasonLabel: "S2", transferType: art, fromTeamId: art === "sell" ? "K-1" : null, toTeamId: art === "buy" ? "K-1" : null, fee, netCashImpact: art === "sell" ? fee : -fee, salary: 5, marketValue: fee, remainingContractLength: 3, happenedAt: "2026-12-27T00:00:00Z" }) as TransferHistoryEntry;

const stempel = (format: "neu" | "alt") => ({ seasonId: "season-2", wechsel: [{ ab: null, format }], ursprung: "neu" as const });

function fixture(opts: { cash: number; historie?: TransferHistoryEntry[]; controlMode?: "manual" | "ai"; sommerGeld?: "neu" | "alt"; seasonId?: string }): GameState {
  const ids = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);
  const controlMode = opts.controlMode ?? "manual";
  return {
    season: { id: opts.seasonId ?? "season-2", name: "Season 2", year: 2027, currentMatchday: 20, matchdayIds: ids },
    seasonState: {
      seasonId: opts.seasonId ?? "season-2",
      schedule: [],
      standings: {},
      matchdayResults: ids.map((matchdayId) => ({ seasonId: "season-2", matchdayId })),
      disciplineResults: [],
      playerDisciplinePerformances: [],
      contractEvents: [],
      seasonSnapshots: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison("season-2"), toepfeS1: "neu" },
      boardConfidence: { "K-1": { value: 5 } },
      sommerGeld: stempel(opts.sommerGeld ?? "neu"),
      teamControlSettings: { "K-1": { teamId: "K-1", controlMode, ownerId: controlMode === "ai" ? "ai" : "user_local" } },
    },
    gamePhase: "season_completed",
    matchdayState: { matchdayId: ids[19], status: "resolved", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [{ ...team(opts.cash), humanControlled: controlMode === "manual" }],
    teamIdentities: [identity()],
    players: Array.from({ length: 30 }, (_, i) => spieler(`frei-${i}`)),
    disciplines: [],
    rosters: Array.from({ length: 12 }, (_, i) => ({ teamId: "K-1", playerId: `kader-${i}`, salary: 5, contractLength: 3 })),
    contracts: [],
    transferListings: [],
    transferHistory: opts.historie ?? [buchung("draft-1", "buy", 140), buchung("draft-2", "buy", 140)],
    playerMoraleState: [],
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}

/** Abrechnung: die Kasse waechst um `ergebnis`. */
function abgerechnet(vorKasse: number, ergebnis: number) {
  const vorher = fixture({ cash: vorKasse });
  const nachher = fixture({ cash: vorKasse + ergebnis });
  return { vorher, nachher, mitTopf: legeSommerGeldAn(vorher, nachher) };
}

describe("Sommergeld", () => {
  it("Ergebnis der Abrechnung mal Satz plus unverbrauchtes Budget, ohne Ruecklage, nie mehr als die Kasse", () => {
    const { vorher, mitTopf } = abgerechnet(3, 22);
    const topf = sommerGeldTopfVon(mitTopf, "K-1")!;
    const rest = berechneVorstandBudgetStand(vorher, "K-1").investition.frei;
    expect(topf.grundlage).toBeCloseTo(22, 2);
    expect(topf.betrag).toBeCloseTo(Math.min(25, topf.satz * 22 + rest), 2);
    const stand = berechneVorstandBudgetStand(mitTopf, "K-1");
    expect(stand.investition.frei).toBeCloseTo(topf.betrag, 2);
    expect(stand.investition.ausgegeben).toBe(0);
    expect(kaufRahmen(mitTopf, "K-1").abloeseFrei).toBeCloseTo(topf.betrag, 2);
  });

  it("Kaeufe danach zehren den Topf auf und er faellt nie unter null; Verkaeufe geben ihren Anteil dazu", () => {
    const { mitTopf } = abgerechnet(3, 22);
    const betrag = sommerGeldTopfVon(mitTopf, "K-1")!.betrag;
    const nachKauf = {
      ...mitTopf,
      teams: [{ ...mitTopf.teams[0]!, cash: mitTopf.teams[0]!.cash - 10 }],
      transferHistory: [...mitTopf.transferHistory!, buchung("sommer", "buy", 10)],
    } as GameState;
    expect(berechneVorstandBudgetStand(nachKauf, "K-1").investition.frei).toBeCloseTo(betrag - 10, 2);
    const zuViel = { ...mitTopf, teams: [{ ...mitTopf.teams[0]!, cash: 1 }], transferHistory: [...mitTopf.transferHistory!, buchung("teuer", "buy", betrag + 5)] } as GameState;
    expect(berechneVorstandBudgetStand(zuViel, "K-1").investition.frei).toBe(0);
    const nachVerkauf = { ...mitTopf, teams: [{ ...mitTopf.teams[0]!, cash: mitTopf.teams[0]!.cash + 8 }], transferHistory: [...mitTopf.transferHistory!, buchung("raus", "sell", 8)] } as GameState;
    expect(berechneVorstandBudgetStand(nachVerkauf, "K-1").investition.frei).toBeGreaterThan(betrag);
  });

  it("ein Minus aus der Abrechnung geht zuerst ab", () => {
    const { mitTopf } = abgerechnet(30, -25);
    const topf = sommerGeldTopfVon(mitTopf, "K-1")!;
    expect(topf.grundlage).toBeCloseTo(-25, 2);
    expect(topf.betrag).toBeLessThanOrEqual(5);
    expect(topf.betrag).toBeGreaterThanOrEqual(0);
  });

  it("KI-Klubs kaufen wie bisher, ohne Regel gibt es keinen Topf, mit der neuen Saison verfaellt er", () => {
    const ki = fixture({ cash: 25, controlMode: "ai" });
    expect(legeSommerGeldAn(fixture({ cash: 3, controlMode: "ai" }), ki)).toBe(ki);
    const alt = fixture({ cash: 25, sommerGeld: "alt" });
    expect(legeSommerGeldAn(fixture({ cash: 3, sommerGeld: "alt" }), alt)).toBe(alt);
    const { mitTopf } = abgerechnet(3, 22);
    expect(sommerGeldTopfVon({ ...mitTopf, season: { ...mitTopf.season, id: "season-3" } } as GameState, "K-1")).toBeNull();
    // Zweite Abrechnung derselben Saison legt nichts neu an.
    expect(legeSommerGeldAn(mitTopf, mitTopf)).toBe(mitTopf);
  });
});
