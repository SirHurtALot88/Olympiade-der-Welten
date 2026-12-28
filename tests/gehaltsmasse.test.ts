import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

// Feste Einnahmen 30: die Rechnung darueber hat ihre eigenen Tests.
vi.mock("@/lib/finance/gehalt-nach-einnahmen", () => ({ festeEinnahmenFuer: () => 30 }));

const { sprengtEinnahmen } = await import("@/lib/contracts/gehaltsmasse");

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
