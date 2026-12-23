import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { awardsZahlenVerdeckt } from "@/lib/foundation/spielerprofil-awards-sicht";

function zustand(spannen: boolean): GameState {
  return {
    season: { id: "season-1", matchdayIds: ["matchday-1"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      ...(spannen ? { scoutSpannen: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
    },
    teams: [{ teamId: "t1" }, { teamId: "t2" }],
    rosters: [
      { id: "r1", playerId: "eigen", teamId: "t1" },
      { id: "r2", playerId: "fremd", teamId: "t2" },
    ],
  } as unknown as GameState;
}

describe("Awards-Reiter: verdeckte Zahlen", () => {
  it("unter Scouting-Spannen sind fremde Spieler verdeckt, eigene nicht", () => {
    const gameState = zustand(true);
    expect(awardsZahlenVerdeckt({ gameState, playerId: "fremd", requestingTeamId: "t1" })).toBe(true);
    expect(awardsZahlenVerdeckt({ gameState, playerId: "ohne-team", requestingTeamId: "t1" })).toBe(true);
    expect(awardsZahlenVerdeckt({ gameState, playerId: "eigen", requestingTeamId: "t1" })).toBe(false);
  });

  it("ohne die Regel zeigt die Bauphase wie das übrige Profil alles", () => {
    expect(awardsZahlenVerdeckt({ gameState: zustand(false), playerId: "fremd", requestingTeamId: "t1" })).toBe(false);
  });
});
