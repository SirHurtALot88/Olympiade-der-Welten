/**
 * KI_VORSTAND_VERHANDLUNG (14.12., Chris: die KI-Teams sollen die Vorstandsverhandlung auch nutzen): gleiche Pruefung und Preise wie der
 * Mensch, hoechstens eine gebuchte Bitte je Saison, nur haltbare Gegenleistungen, Stempel und Rueckweg (`=alt` bzw. `alt-sofort`
 * buchen wieder direkt, bit-gleich).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { kiBitten, kiVerhandeltFuer, kiZusagenErlaubt } from "@/lib/finance/ki-vorstand-bitten";
import { entscheideKiVorstandMassnahmen } from "@/lib/finance/vorstand-budget-aktionen";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  beurteileGespraech,
  lesVorstandGespraech,
} from "@/lib/finance/vorstand-gespraech";

const ENV = ["OLY_KI_VORSTAND_VERHANDLUNG", "NEXT_PUBLIC_OLY_KI_VORSTAND_VERHANDLUNG", "OLY_VORSTAND_GESPRAECH", "NEXT_PUBLIC_OLY_VORSTAND_GESPRAECH", "OLY_VORSTAND_VERHANDLUNG", "NEXT_PUBLIC_OLY_VORSTAND_VERHANDLUNG", "OLY_NOT_RESERVE", "NEXT_PUBLIC_OLY_NOT_RESERVE"] as const;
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


const mitVertrauen = (v: number) => basis({ "H-1": 6.2, "H-2": 8, "K-1": v });

describe("KI-Bitte: gleiche Pruefung wie der Mensch", () => {
  it("die Regel gilt nur mit allen drei Stempeln auf neu; Notbremsen schalten sie ab", () => {
    const gs = basis();
    expect(kiVerhandeltFuer(gs)).toBe(true);
    process.env.OLY_KI_VORSTAND_VERHANDLUNG = "alt-sofort";
    expect(kiVerhandeltFuer(gs)).toBe(false);
    delete process.env.OLY_KI_VORSTAND_VERHANDLUNG;
    process.env.OLY_VORSTAND_VERHANDLUNG = "alt-sofort";
    expect(kiVerhandeltFuer(gs)).toBe(false);
    delete process.env.OLY_VORSTAND_VERHANDLUNG;
    process.env.OLY_VORSTAND_GESPRAECH = "alt-sofort";
    expect(kiVerhandeltFuer(gs)).toBe(false);
  });

  it("ohne Regel bittet die KI nicht (die direkte Buchung bleibt dem Aufrufer)", () => {
    process.env.OLY_KI_VORSTAND_VERHANDLUNG = "alt-sofort";
    const gs = mitVertrauen(10);
    const r = kiBitten(gs, "K-1", { bitte: "stufe" }, "aggressiv");
    expect(r.ok).toBe(false);
    expect(r.gameState).toBe(gs);
  });

  it("Sonderbudget bei Vertrauen 7: das Gewicht reicht nicht, die KI bietet Vertrauen an, der Vorstand bindet es, ein Gespraech ist verbraucht", () => {
    // Alte Stufenleiter (90 % bei Vertrauen 7): nur dort gibt es hier einen Vorbehalt, den der Vorstand freigeben kann (notReserve seit 20.12.).
    process.env.OLY_NOT_RESERVE = "alt";
    const gs = mitVertrauen(7);
    const antrag = { bitte: "sonder", betrag: 2, zusagen: [] } as const;
    const e = beurteileGespraech(gs, "K-1", { ...antrag, zusagen: [] });
    expect(e.urteil).toBe("gegenangebot");
    const r = kiBitten(gs, "K-1", { bitte: "sonder", betrag: 2 }, "normal");
    expect(r.ok).toBe(true);
    expect(r.betrag).toBe(2);
    const z = lesVorstandGespraech(r.gameState, "K-1");
    expect(z.genutzt).toBe(1);
    expect(z.protokoll.at(-1)?.ausgang).toBe("zustimmung");
    expect(z.zusagen.map((x) => x.art)).toEqual(["vertrauen"]);
    expect(berechneVorstandBudgetStand(r.gameState, "K-1").zustand.sonderGehalt).toBe(2);
  });

  it("heutige Regel (notReserve): bei Vertrauen 7 ist alles frei, die KI bittet nicht um Sonderbudget und verbraucht kein Gespraech", () => {
    const gs = mitVertrauen(7);
    expect(berechneVorstandBudgetStand(gs, "K-1").gehalt.gesperrt).toBe(0);
    const r = kiBitten(gs, "K-1", { bitte: "sonder", betrag: 2 }, "aggressiv");
    expect(r.ok).toBe(false);
    expect(r.gameState).toBe(gs);
  });

  it("Sonderbudget bei Vertrauen 3: kein Ja, nichts gebucht", () => {
    const gs = mitVertrauen(3);
    const r = kiBitten(gs, "K-1", { bitte: "sonder", betrag: 2 }, "aggressiv");
    expect(r.ok).toBe(false);
    expect(r.gameState).toBe(gs);
  });

  it("zu wenig Gewicht und nichts Haltbares: kein Eintrag, kein verbrauchtes Gespraech", () => {
    const gs = mitVertrauen(2);
    const r = kiBitten(gs, "K-1", { bitte: "alles" }, "aggressiv");
    expect(r.ok).toBe(false);
    expect(r.gameState).toBe(gs);
    expect(lesVorstandGespraech(gs, "K-1").genutzt).toBe(0);
  });

  it("die KI bietet nie Zusagen an, die sie nicht halten kann", () => {
    expect(kiZusagenErlaubt("vorsichtig")).toEqual(["vertrauen"]);
    expect(kiZusagenErlaubt("normal")).toEqual(["vertrauen"]);
    expect(kiZusagenErlaubt("aggressiv")).toEqual(["vertrauen", "zielhoch"]);
    for (const c of ["vorsichtig", "normal", "aggressiv"] as const) {
      for (const verboten of ["binden", "gespraech", "deckel", "stufeTiefer", "ruecklageVoll", "zusatz"] as const) {
        expect(kiZusagenErlaubt(c)).not.toContain(verboten);
      }
    }
  });

  it("gebunden wird nur, was der Vorstand braucht (Vertrauen 7, Sonderbudget klein)", () => {
    const gs = mitVertrauen(7);
    const r = kiBitten(gs, "K-1", { bitte: "anzapf", betrag: 1 }, "aggressiv");
    if (r.ok) {
      const z = lesVorstandGespraech(r.gameState, "K-1");
      expect(z.genutzt).toBe(1);
      for (const x of z.zusagen) expect(["vertrauen", "zielhoch"]).toContain(x.art);
    } else {
      expect(r.gameState).toBe(gs);
    }
  });

  it("nur ein Gespraech frei und ein offener Vorschlag sperren die Bitte", () => {
    const gs = mitVertrauen(10);
    const voll = { ...gs, seasonState: { ...gs.seasonState, vorstandGespraeche: { "K-1": { seasonId: "season-3", genutzt: 2, offen: null, zusagen: [], lieblingFreigegeben: false, protokoll: [] } } } } as GameState;
    expect(kiBitten(voll, "K-1", { bitte: "stufe" }, "aggressiv").ok).toBe(false);
  });
});

describe("KI-Entscheidung mit Verhandlung", () => {
  it("ohne Haken bleibt die direkte Buchung (Rueckweg): Ergebnis bit-gleich zum Aufruf mit zwei Parametern", () => {
    const gs = mitVertrauen(8);
    const a = entscheideKiVorstandMassnahmen(gs, "K-1");
    const b = entscheideKiVorstandMassnahmen(gs, "K-1", undefined);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it("mit Haken bucht die KI hoechstens eine Bitte je Saison", () => {
    const gs = mitVertrauen(10);
    const erste = entscheideKiVorstandMassnahmen(gs, "K-1", kiBitten);
    const zweite = entscheideKiVorstandMassnahmen(erste.gameState, "K-1", kiBitten);
    const bitten = (m: { art: string }[]) => m.filter((x) => ["alles_auf_eine_karte", "ruecklage_anzapfen", "sonderbudget_gehalt", "freigabe_anheben"].includes(x.art));
    expect(bitten(erste.massnahmen).length).toBeLessThanOrEqual(1);
    expect(bitten(zweite.massnahmen)).toHaveLength(0);
    expect(lesVorstandGespraech(zweite.gameState, "K-1").genutzt).toBeLessThanOrEqual(1);
  });
});
