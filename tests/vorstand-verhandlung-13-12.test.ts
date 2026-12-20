// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * VORSTAND_VERHANDLUNG „neu" (13.12., Chris: der Basiswert war zu hoch, die Preise je Forderung und je Vorstands-Typ verschieden,
 * der Vorstand soll nachverhandeln): Vertrauen x1,25, Preisliste je Typ, Gegenvorschlag nach Typ-Geschmack, „kleiner“-Vorschlag,
 * Rueckweg und Notbremse. Die Rechnung davor (x2) prueft `tests/vorstand-gespraech-neu-13-12.test.ts` mit `alt-sofort`.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  BITTE_PREIS,
  BITTE_PREIS_NEU,
  BITTE_TYP_FAKTOR,
  beurteileGespraech,
  festerBittePreis,
  gespraechCharakter,
  gegenangebotSpanneFuer,
  stelleGespraechAntrag,
  vertrauensGewicht,
  verhandlungNeuFuer,
  ZUSAGE_WERT,
  type GespraechCharakter,
} from "@/lib/finance/vorstand-gespraech";

const ENV = ["OLY_VORSTAND_GESPRAECH", "NEXT_PUBLIC_OLY_VORSTAND_GESPRAECH", "OLY_VORSTAND_VERHANDLUNG", "NEXT_PUBLIC_OLY_VORSTAND_VERHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

function team(teamId: string, humanControlled: boolean): Team {
  return { teamId, shortCode: teamId, name: `Team ${teamId}`, budget: 120, cash: 90, identityId: teamId, humanControlled, rosterLimit: 12, logoPath: null } as Team;
}
function identity(teamId: string, partial: Partial<TeamIdentity> = {}): TeamIdentity {
  return {
    teamId,
    playerType: null,
    pow: 8,
    spe: 7,
    men: 5,
    soc: 3,
    ambition: partial.ambition ?? 6,
    finances: partial.finances ?? 6,
    boardConfidence: 7,
    harmony: 5,
    manners: 5,
    popularity: 5,
    cooperation: 5,
    playerMin: 7,
    playerOpt: 10,
  } as TeamIdentity;
}
function player(id: string, marketValue: number): Player {
  return {
    id,
    name: id,
    rating: 60,
    marketValue,
    salaryDemand: 5,
    className: "Hero",
    race: "Human",
    alignment: "N",
    gender: "f",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40, spe: 40, men: 40, soc: 40 },
    preferredDisciplineIds: [],
    disciplineRatings: { d1: 50 },
    disciplineTierCounts: { above20: 1, above40: 1, above60: 0, above80: 0 },
    fatigue: 0,
    form: 0,
    potential: 0,
    portraitPath: null,
    portraitUrl: null,
  } as unknown as Player;
}
function roster(teamId: string, playerId: string, ende: number): RosterEntry {
  return { id: `roster:${teamId}:${playerId}`, teamId, playerId, contractLength: ende - 3 + 1, contractEndSeasonNumber: ende, salary: 3, upkeep: 4, purchasePrice: 20, currentValue: 20, joinedSeasonId: "season-1" } as RosterEntry;
}

/** Saison 3, zwei menschliche Teams (H-1 Kaufmann, H-2 Kassenwart) und ein KI-Team. Noch kein Spieltag gespielt. */
function fixture(vertrauen: Record<string, number> = { "H-1": 6.2, "H-2": 8, "K-1": 5 }): GameState {
  const teams = [team("H-1", true), team("H-2", true), team("K-1", false)];
  const players: Player[] = [];
  const rosters: RosterEntry[] = [];
  const enden = [3, 4, 5, 6, 4, 5, 3, 6, 4, 5];
  for (const t of teams) {
    enden.forEach((ende, i) => {
      const id = `${t.teamId}-p${i}`;
      players.push(player(id, 30 - i));
      rosters.push(roster(t.teamId, id, ende));
    });
  }
  return {
    season: { id: "season-3", name: "Season 3", year: 2026, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-3",
      schedule: [],
      standings: { "K-1": { points: 100, rank: 1 }, "H-2": { points: 90, rank: 2 }, "H-1": { points: 80, rank: 3 } },
      boardConfidence: Object.fromEntries(Object.entries(vertrauen).map(([k, v]) => [k, { teamId: k, value: v, pressure: 11 - v, warnings: [] }])),
      matchdayResults: [],
      disciplineResults: [],
      playerDisciplinePerformances: [],
      contractEvents: [],
      seasonSnapshots: [],
    },
    gamePhase: "transfer_buy_phase",
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams,
    teamIdentities: [identity("H-1"), identity("H-2", { finances: 9, ambition: 3 }), identity("K-1")],
    players,
    disciplines: [],
    rosters,
    contracts: [],
    transferListings: [],
    transferHistory: [],
    playerMoraleState: players.map((p) => ({ playerId: p.id, teamId: p.id.slice(0, 3), morale: 60, visibleMood: "neutral", lastUpdatedSeasonId: "season-3", reasons: [], contractIntent: "open" })),
    logs: [],
    mappingReport: {},
  } as unknown as GameState;
}

/** Mit festem Vertrauen: der Refresh rechnet das Vertrauen aus den Zielen neu, danach wird es gesetzt (wie der Spielstand nach einer Abrechnung). */
const basis = (vertrauen: Record<string, number> = { "H-1": 6.2, "H-2": 8, "K-1": 5 }) => {
  const gs = refreshTeamObjectiveState(fixture(vertrauen));
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      boardConfidence: Object.fromEntries(Object.entries(gs.seasonState.boardConfidence ?? {}).map(([k, v]) => [k, { ...v, value: vertrauen[k] ?? v.value }])),
    },
  } as GameState;
};

const TYPEN: GespraechCharakter[] = ["antreiber", "kaufmann", "kassenwart"];

describe("Verhandlung: Vertrauen x1,25 und Preisliste je Typ", () => {
  it("das Vertrauen wiegt x1,25, mit =alt-sofort wieder x2", () => {
    const gs = basis();
    expect(verhandlungNeuFuer(gs)).toBe(true);
    expect(vertrauensGewicht(gs, 6.2)).toBe(7.8);
    expect(beurteileGespraech(gs, "H-1", { bitte: "stufe", zusagen: [] }).gewicht).toBe(7.8);
    process.env.OLY_VORSTAND_VERHANDLUNG = "alt-sofort";
    expect(verhandlungNeuFuer(gs)).toBe(false);
    expect(vertrauensGewicht(gs, 6.2)).toBe(12.4);
    expect(beurteileGespraech(gs, "H-1", { bitte: "stufe", zusagen: [] }).gewicht).toBe(12.4);
  });

  it("jede feste Bitte ist je Typ verschieden teuer; alt gilt der Grundpreis fuer alle", () => {
    const gs = basis();
    for (const bitte of ["ziel", "liebling", "stufe", "alles"] as const) {
      const preise = TYPEN.map((c) => festerBittePreis(gs, bitte, c));
      expect(preise[0]).toBeCloseTo(Math.round(BITTE_PREIS_NEU[bitte] * BITTE_TYP_FAKTOR[bitte].antreiber * 10) / 10, 5);
      expect(new Set(preise).size).toBe(3);
    }
    // Antreiber haelt an seinem Lieblingsspieler fest, der Kassenwart gibt ihn leicht her; beim Gehaltsgeld ist es umgekehrt.
    expect(festerBittePreis(gs, "liebling", "antreiber")).toBeGreaterThan(festerBittePreis(gs, "liebling", "kassenwart"));
    expect(BITTE_TYP_FAKTOR.sonder.kassenwart).toBeGreaterThan(BITTE_TYP_FAKTOR.sonder.antreiber);
    process.env.OLY_VORSTAND_VERHANDLUNG = "alt-sofort";
    for (const bitte of ["ziel", "liebling", "stufe", "alles"] as const) {
      for (const c of TYPEN) expect(festerBittePreis(gs, bitte, c)).toBe(BITTE_PREIS[bitte]);
    }
  });

  it("ein Team mit mittlerem Vertrauen braucht fuer Lieblingsspieler und Freigabe eine Gegenleistung", () => {
    const gs = basis({ "H-1": 6.5, "H-2": 6.5, "K-1": 5 });
    const liebling = beurteileGespraech(gs, "H-1", { bitte: "liebling", zusagen: [] });
    expect(liebling.urteil).not.toBe("zustimmung");
    const stufe = beurteileGespraech(gs, "H-1", { bitte: "stufe", zusagen: [] });
    expect(stufe.urteil).not.toBe("zustimmung");
    // Mit sehr hohem Vertrauen geht der Lieblingsspieler weiter allein durch, „Alles auf eine Karte“ nie.
    const stark = basis({ "H-1": 9.5, "H-2": 9.5, "K-1": 9.5 });
    expect(beurteileGespraech(stark, "H-1", { bitte: "liebling", zusagen: [] }).urteil).toBe("zustimmung");
    expect(beurteileGespraech(stark, "H-1", { bitte: "alles", zusagen: [] }).urteil).not.toBe("zustimmung");
  });

  it("die Spanne fuers Gegenangebot waechst auf 12, alt bleibt 10", () => {
    const gs = basis();
    expect(gegenangebotSpanneFuer(gs)).toBe(12);
    process.env.OLY_VORSTAND_VERHANDLUNG = "alt-sofort";
    expect(gegenangebotSpanneFuer(gs)).toBe(10);
  });
});

describe("Verhandlung: Nachverhandeln", () => {
  it("der Gegenvorschlag nennt die Zusage, die der Typ am liebsten hat; alt die kleinste passende", () => {
    const gs = basis({ "H-1": 6.8, "H-2": 6.8, "K-1": 5 });
    const { charakter } = gespraechCharakter(gs, "H-1");
    const e = beurteileGespraech(gs, "H-1", { bitte: "liebling", zusagen: [] });
    expect(e.urteil).toBe("gegenangebot");
    expect(e.vorschlag).toHaveLength(1);
    const frei = (Object.keys(e.zusagenVerfuegbar) as Array<keyof typeof e.zusagenVerfuegbar>).filter((a) => e.zusagenVerfuegbar[a] == null);
    const besterWert = Math.max(...frei.filter((a) => ZUSAGE_WERT[a][charakter] >= e.luecke).map((a) => ZUSAGE_WERT[a][charakter]));
    expect(ZUSAGE_WERT[e.vorschlag[0]!][charakter]).toBe(besterWert);
    process.env.OLY_VORSTAND_VERHANDLUNG = "alt-sofort";
    const alt = beurteileGespraech(gs, "H-1", { bitte: "liebling", zusagen: [] });
    const kleinsterWert = Math.min(...frei.filter((a) => ZUSAGE_WERT[a][charakter] >= alt.luecke).map((a) => ZUSAGE_WERT[a][charakter]));
    if (alt.urteil === "gegenangebot") expect(ZUSAGE_WERT[alt.vorschlag[0]!][charakter]).toBe(kleinsterWert);
  });

  it("Sonderbudget: der Vorstand nennt einen kleineren Betrag, den er mitträgt; mit ihm stimmt er zu", () => {
    const gs = basis({ "H-1": 6, "H-2": 8, "K-1": 5 });
    const stand = berechneVorstandBudgetStand(gs, "H-1");
    expect(stand.gedeckelt).toBe(true);
    const gross = Math.floor(stand.gehalt.gesperrt * 2) / 2;
    expect(gross).toBeGreaterThanOrEqual(2);
    const e = beurteileGespraech(gs, "H-1", { bitte: "sonder", betrag: gross, zusagen: [] });
    expect(e.urteil).not.toBe("zustimmung");
    expect(e.kleiner).not.toBeNull();
    expect(e.kleiner!).toBeLessThan(gross);
    expect(e.kleiner! % 0.5).toBe(0);
    const klein = beurteileGespraech(gs, "H-1", { bitte: "sonder", betrag: e.kleiner!, zusagen: [] });
    expect(klein.urteil).toBe("zustimmung");
    const r = stelleGespraechAntrag(gs, "H-1", { bitte: "sonder", betrag: e.kleiner!, zusagen: [] });
    expect(r.ausgang).toBe("zustimmung");
  });

  it("alt: kein kleinerer Vorschlag", () => {
    process.env.OLY_VORSTAND_VERHANDLUNG = "alt-sofort";
    const gs = basis({ "H-1": 6, "H-2": 8, "K-1": 5 });
    const stand = berechneVorstandBudgetStand(gs, "H-1");
    const e = beurteileGespraech(gs, "H-1", { bitte: "sonder", betrag: Math.floor(stand.gehalt.gesperrt * 2) / 2, zusagen: [] });
    expect(e.kleiner ?? null).toBeNull();
  });
});
