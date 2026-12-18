import { describe, expect, it } from "vitest";
import type { GameState, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { resolveVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (teamId: string, cash: number): Team => ({ teamId, shortCode: teamId, name: teamId, budget: cash, cash, identityId: teamId, humanControlled: false, rosterLimit: 16, logoPath: null }) as Team;
const identity = (teamId: string, vertrauen: number): TeamIdentity => ({ teamId, boardConfidence: vertrauen, ambition: 8, finances: 5, playerMin: 10, playerOpt: 13 }) as TeamIdentity;

function fixture(format: "neu" | "alt"): GameState {
  return {
    season: { id: "season-1", name: "Season 1", year: 2026, currentMatchday: 1, matchdayIds: ["md-1"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison("season-1"), toepfeS1: "neu" },
      spitzenbudget: { seasonId: "season-1", wechsel: [{ ab: null, format }] },
    },
    teams: [team("M-M", 447), team("K-2", 300)],
    teamIdentities: [identity("M-M", 3), identity("K-2", 3)],
    rosters: [],
    players: [],
    transferHistory: [],
  } as unknown as GameState;
}

describe("Spitzenbudget in Saison 1", () => {
  it("neu: das groesste Budget bekommt 100 %, das andere Team mit demselben Vertrauen 80 %", () => {
    const gs = fixture("neu");
    expect(resolveVorstandFreigabe(gs, "M-M").anteil).toBe(1);
    expect(resolveVorstandFreigabe(gs, "K-2").anteil).toBe(0.8);
  });
  it("Rueckweg alt: beide 80 %", () => {
    const gs = fixture("alt");
    expect(resolveVorstandFreigabe(gs, "M-M").anteil).toBe(0.8);
  });
});
