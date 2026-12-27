/**
 * Sommergeld, Teil 2 (Chris 27.12.): sein Urteil vor der Saison aendert nur den Rest, nie unter null, nur bis zum Winter und nie
 * unter das Kader-Minimum. Fixture wie in `sommer-geld.test.ts`, neue Saison mit dem Topf der Vorsaison.
 */
import { describe, expect, it } from "vitest";

import type { GameState, Player, Team, TeamIdentity, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { beantworteSommerUrteil, pruefeSommerZusagen, sommerOptionen, stelleSommerUrteile } from "@/lib/finance/sommer-urteil";
import { sommerUrteilVon } from "@/lib/finance/sommer-urteil-lesen";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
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

function neueSaison(cash: number, opts: { kader?: number; matchday?: number; controlMode?: "manual" | "ai" } = {}): GameState {
  const basis = fixture({ cash, historie: [], controlMode: opts.controlMode });
  return {
    ...basis,
    gamePhase: "season_active",
    matchdayState: { ...basis.matchdayState, matchdayId: `matchday-${opts.matchday ?? 1}`, status: "planning" },
    rosters: basis.rosters.slice(0, opts.kader ?? 12),
    seasonState: {
      ...basis.seasonState,
      matchdayResults: [],
      sommerGeldToepfe: { "K-1": { seasonId: "season-1", grundlage: 20, satz: 1, rest: 0, betrag: 20, kasseVorher: 3, kasseNachher: 23, ausgegebenStart: 0, verkaeufeStart: 0 } },
    },
  } as GameState;
}

const frei = (gs: GameState) => berechneVorstandBudgetStand(gs, "K-1").investition.frei;

describe("Sommergeld: sein Urteil", () => {
  it("bei leerer Kasse: sparen; zugesagt alles, verhandelt zwei Drittel, abgelehnt so viel wie ohne Antwort", () => {
    const vorher = neueSaison(3);
    const gs = stelleSommerUrteile(vorher);
    const urteil = sommerUrteilVon(gs, "K-1")!;
    expect(urteil.urteil).toBe("sparen");
    expect(frei(gs)).toBeCloseTo(frei(vorher) / 3, 1);
    const optionen = Object.fromEntries(sommerOptionen(gs, "K-1").map((o) => [o.antwort, o.frei]));
    expect(optionen.zusagen).toBeCloseTo(frei(vorher), 1);
    expect(optionen.verhandeln).toBeCloseTo((2 * frei(vorher)) / 3, 1);
    expect(optionen.ablehnen).toBeCloseTo(frei(gs), 2);
    for (const antwort of ["zusagen", "verhandeln", "ablehnen"]) {
      const r = beantworteSommerUrteil(gs, "K-1", antwort);
      expect(r.ok).toBe(true);
      expect(frei(r.gameState)).toBeCloseTo(optionen[antwort]!, 2);
      expect(beantworteSommerUrteil(r.gameState, "K-1", "zusagen").reason).toBe("schon_beantwortet");
    }
  });

  it("Zusage wird am Deadline Day geprueft", () => {
    const gs = beantworteSommerUrteil(stelleSommerUrteile(neueSaison(3)), "K-1", "zusagen").gameState;
    expect(sommerUrteilVon(pruefeSommerZusagen(gs), "K-1")!.erfuellt).toBe(false);
    const gespart = { ...gs, rosters: gs.rosters.map((r) => ({ ...r, salary: 3 })) } as GameState;
    expect(sommerUrteilVon(pruefeSommerZusagen(gespart), "K-1")!.erfuellt).toBe(true);
  });

  it("nie geantwortet gilt am Deadline Day als abgelehnt, ohne dass sich das Budget aendert", () => {
    const gs = stelleSommerUrteile(neueSaison(3));
    const nach = pruefeSommerZusagen(gs);
    expect(sommerUrteilVon(nach, "K-1")!.antwort).toBe("ablehnen");
    expect(frei(nach)).toBeCloseTo(frei(gs), 2);
    expect(pruefeSommerZusagen(nach)).toBe(nach);
  });

  it("volle Kasse: kein Sparen, keine Kuerzung", () => {
    const vorher = neueSaison(400);
    const gs = stelleSommerUrteile(vorher);
    expect(sommerUrteilVon(gs, "K-1")!.urteil).not.toBe("sparen");
    expect(frei(gs)).toBeGreaterThanOrEqual(frei(vorher));
  });

  it("unter dem Kader-Minimum kuerzt er nicht; nach dem Winter wirkt nichts mehr; KI bekommt kein Urteil", () => {
    const duenn = neueSaison(3, { kader: 6 });
    expect(frei(stelleSommerUrteile(duenn))).toBeCloseTo(frei(duenn), 2);
    const gs = stelleSommerUrteile(neueSaison(3));
    const spaet = { ...gs, matchdayState: { ...gs.matchdayState, matchdayId: "matchday-11" } } as GameState;
    expect(beantworteSommerUrteil(spaet, "K-1", "zusagen").reason).toBe("zu_spaet");
    expect(sommerUrteilVon(stelleSommerUrteile(neueSaison(3, { controlMode: "ai" })), "K-1")).toBeNull();
    expect(stelleSommerUrteile(gs)).toBe(gs);
  });
});
