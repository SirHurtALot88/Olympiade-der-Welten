import { describe, expect, it } from "vitest";

import { festeVerkaeufeFuer, standMitFestenVerkaeufen } from "@/lib/market/feste-verkaeufe";
import type { GameState } from "@/lib/data/olyDataTypes";

function stand(angebotStatus: string): GameState {
  return {
    season: { id: "season-1", matchdayIds: ["matchday-1"], currentMatchday: 1 },
    matchdayState: { matchdayId: "matchday-1" },
    gamePhase: "season_active",
    seasonState: {
      angebote: [{ id: "a1", seasonId: "season-1", kaeuferTeamId: "B", verkaeuferTeamId: "A", playerId: "p1", activePlayerId: "r1", betrag: 10, status: angebotStatus }],
    },
    teams: [{ teamId: "A", cash: 5 }, { teamId: "B", cash: 50 }],
    rosters: [{ id: "r1", teamId: "A", playerId: "p1", contractLength: 1, salary: 2 }],
    players: [{ id: "p1", name: "Test", marketValue: 10, salary: 2, attributes: {} }],
    transferHistory: [],
    teamIdentities: [],
  } as unknown as GameState;
}

describe("feste Verkäufe", () => {
  it("zählt ein angenommenes Angebot als Geld und nimmt den Spieler aus dem Kader", () => {
    const vorher = stand("angenommen");
    const [verkauf] = festeVerkaeufeFuer(vorher, "A");
    expect(verkauf?.quelle).toBe("angebot");
    expect(verkauf!.erloes).toBeGreaterThan(0);
    const { gameState } = standMitFestenVerkaeufen(vorher, "A");
    expect(gameState.teams[0].cash).toBeCloseTo(5 + verkauf!.erloes, 2);
    expect(gameState.rosters).toHaveLength(0);
    expect(gameState.transferHistory).toHaveLength(1);
    expect(vorher.rosters).toHaveLength(1);
  });

  it("zählt ein offenes Angebot nicht", () => {
    const vorher = stand("offen");
    expect(festeVerkaeufeFuer(vorher, "A")).toEqual([]);
    expect(standMitFestenVerkaeufen(vorher, "A").gameState).toBe(vorher);
  });
});
