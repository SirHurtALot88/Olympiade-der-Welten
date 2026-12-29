/** Der Rivale (Vorstandsziel, Verhandlungstisch) kommt in Spielen mit Saisonkalender aus der eigenen Liga (27.12.). */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { getPrimaryTeamRivalry } from "@/lib/rivalries/team-rivalries";

const spiel = (teamIds: string[], leagueByTeamId: Record<string, "liga1" | "liga2">): GameState =>
  ({
    gamePhase: "season_active",
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"], currentMatchday: 1 },
    matchdayState: { matchdayId: "md-1", status: "planning" },
    teams: teamIds.map((teamId) => ({ teamId, name: teamId })),
    teamIdentities: [],
    seasonState: { seasonId: "season-1", matchdayResults: [], leagueByTeamId },
  }) as unknown as GameState;

const gegner = (gameState: GameState, teamId: string) => {
  const r = getPrimaryTeamRivalry(gameState, teamId);
  return r ? (r.teamAId === teamId ? r.teamBId : r.teamAId) : null;
};

// Golden Gladiators: Last Ride -5, Lost Kingdom -4, Hell Raisers -3, Cash Creators 0.
const ligen = { "G-G": "liga1", "L-K": "liga1", "H-R": "liga1", "C-C": "liga1", "L-R": "liga2" } as const;

describe("Rivale aus der eigenen Liga", () => {
  const teams = ["G-G", "L-R", "L-K", "H-R", "C-C"];

  it("mit Kalender: der unbeliebteste Klub der eigenen Liga, nicht der aus der anderen", () => {
    expect(gegner(stempleSaisonKalenderNeuesSpiel(spiel(teams, ligen)), "G-G")).toBe("L-K");
  });

  it("ohne Kalender (laufende Spielstände) bleibt die bisherige Wahl", () => {
    expect(gegner(spiel(["G-G", "L-R", "C-C"], ligen), "G-G")).toBe("L-R");
  });

  it("ohne echte Rivalität in der Liga zählt die stärkste Abneigung, ganz ohne Abneigung keiner", () => {
    // Golden Gladiators gegen Hell Raisers ist echte Rivalität, gegen Armageddon Aftermath nur Abneigung.
    const nurLeise = stempleSaisonKalenderNeuesSpiel(spiel(["G-G", "A-A", "L-R"], { "G-G": "liga1", "A-A": "liga1", "L-R": "liga2" }));
    expect(gegner(nurLeise, "G-G")).toBe("A-A");
    const keiner = stempleSaisonKalenderNeuesSpiel(spiel(["G-G", "C-C"], { "G-G": "liga1", "C-C": "liga1" }));
    expect(gegner(keiner, "G-G")).toBeNull();
  });
});
