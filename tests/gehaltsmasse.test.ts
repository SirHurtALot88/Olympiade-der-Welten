import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

// Feste Einnahmen 30: die Rechnung darueber hat ihre eigenen Tests.
vi.mock("@/lib/finance/gehalt-nach-einnahmen", () => ({ festeEinnahmenFuer: () => 30 }));

const { sprengtEinnahmen } = await import("@/lib/contracts/gehaltsmasse");
const { abstiegsLage } = await import("@/lib/contracts/abstiegs-wagnis");

/** 14 Spieler zu je 2 (Summe 28), p0 laeuft aus. */
function spielstand(opt: { regel?: boolean; kasse?: number; kader?: number; abgabe?: string[] } = {}): GameState {
  return {
    season: { id: "season-1", matchdayIds: ["md-1"] },
    teams: [{ teamId: "K", cash: opt.kasse ?? 0 }],
    rosters: Array.from({ length: opt.kader ?? 14 }, (_, i) => ({ id: `p${i}`, teamId: "K", playerId: `p${i}`, salary: 2, contractLength: i === 0 ? 1 : 2 })),
    players: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      ...(opt.regel === false ? {} : { kiVertragsMass: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } }),
      ...(opt.abgabe ? { vertragsMitteAbgabe: { seasonId: "season-1", liste: opt.abgabe.map((playerId) => ({ teamId: "K", playerId })) } } : {}),
    },
  } as unknown as GameState;
}

const frage = (gs: GameState, neuesGehalt: number, wichtig = false) => sprengtEinnahmen(gs, { teamId: "K", playerId: "p0", neuesGehalt, wichtig });

describe("Gehaltsmasse: KI verlaengert mit Mass", () => {
  it("die ganze Summe zaehlt: 26 gebunden plus 4 passt, plus 5 nicht", () => {
    expect(frage(spielstand(), 4)).toBe(false);
    expect(frage(spielstand(), 5)).toBe(true);
  });

  it("Wichtige bekommen 10 % mehr Raum", () => {
    expect(frage(spielstand(), 5, true)).toBe(false);
    expect(frage(spielstand(), 8, true)).toBe(true);
  });

  it("Ruecklagen tragen voruebergehend mehr, keine harte Kappe", () => {
    expect(frage(spielstand({ kasse: 40 }), 8)).toBe(false);
  });

  it("wen der Klub abgibt, zaehlt nicht mehr", () => {
    expect(frage(spielstand({ abgabe: ["p13"] }), 5)).toBe(false);
  });

  it("nie gesperrt: kleiner Kader, kein Aufschlag, ohne Stempel", () => {
    expect(frage(spielstand({ kader: 12 }), 20)).toBe(false);
    expect(frage(spielstand(), 2)).toBe(false);
    expect(frage(spielstand({ regel: false }), 20)).toBe(false);
  });
});

describe("Gehaltsmasse: Kredit und Abstieg", () => {
  const kredit = (gs: GameState, betrag: number) =>
    ({ ...gs, seasonState: { ...gs.seasonState, loans: [{ borrowerTeamId: "K", status: "active", principalOutstanding: betrag }] } }) as unknown as GameState;

  it("geliehenes Geld ist keine Ruecklage", () => {
    expect(frage(spielstand({ kasse: 40 }), 8)).toBe(false);
    expect(frage(kredit(spielstand({ kasse: 40 }), 30), 8)).toBe(true);
  });

  it("im Minus nur noch die Wichtigen, auch ohne Aufschlag", () => {
    const gs = kredit(spielstand({ kasse: 5 }), 20);
    expect(frage(gs, 2)).toBe(true);
    expect(frage(gs, 2, true)).toBe(false);
  });

  const abgestiegen = (ambition: number, saison: string) => {
    const gs = kredit(spielstand({ kasse: 5 }), 20);
    return {
      ...gs,
      season: { ...gs.season, id: saison },
      teamIdentities: [{ teamId: "K", ambition }],
      seasonState: {
        ...gs.seasonState,
        leagueByTeamId: { K: "liga2" },
        kiVertragsMass: { seasonId: saison, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" },
        leagueMovementLogs: [{ seasonId: "season-2", relegatedTeamIds: ["K"] }],
      },
    } as unknown as GameState;
  };

  it("mutige Manager wagen, vorsichtige sparen, danach zahlt der Wagemutige", () => {
    expect(abstiegsLage(abgestiegen(10, "season-3"), "K")).toBe("wagt");
    expect(abstiegsLage(abgestiegen(3, "season-3"), "K")).toBe("spart");
    expect(abstiegsLage(abgestiegen(10, "season-4"), "K")).toBe("gescheitert");
    expect(abstiegsLage(abgestiegen(3, "season-4"), "K")).toBe("keins");
    expect(frage(abgestiegen(10, "season-3"), 20)).toBe(false);
    expect(frage(abgestiegen(3, "season-3"), 20)).toBe(true);
  });
});
