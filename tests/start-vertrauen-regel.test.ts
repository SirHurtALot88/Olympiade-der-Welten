// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
import { describe, expect, it } from "vitest";
import type { GameState, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { resolveVorstandFreigabe, startVertrauenAusIdentitaet } from "@/lib/finance/vorstand-budgetfreigabe";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const team = (teamId: string): Team => ({ teamId, shortCode: teamId, name: teamId, budget: 300, cash: 300, identityId: teamId, humanControlled: false, rosterLimit: 16, logoPath: null }) as Team;
const identity = (teamId: string, vertrauen: number): TeamIdentity => ({ teamId, boardConfidence: vertrauen, ambition: 8, finances: 5, playerMin: 10, playerOpt: 13 }) as TeamIdentity;

function fixture(format: "neu" | "alt", saison = 1): GameState {
  const seasonId = `season-${saison}`;
  return {
    season: { id: seasonId, name: `Season ${saison}`, year: 2026, currentMatchday: 1, matchdayIds: ["md-1"] },
    seasonState: {
      seasonId,
      matchdayResults: [],
      wirtschaftsRegeln: { ...wirtschaftsRegelnFuerNeueSaison(seasonId), toepfeS1: "neu" },
      startVertrauen: { seasonId, wechsel: [{ ab: null, format }] },
    },
    teams: [team("M-M"), team("K-2"), team("K-3")],
    teamIdentities: [identity("M-M", 3), identity("K-2", 9), identity("K-3", 1.7)],
    rosters: [],
    players: [],
    transferHistory: [],
  } as unknown as GameState;
}

describe("Start-Vertrauen: alle starten mit 5 (Chris 18.12.)", () => {
  it("neu: jedes Team startet mit 5 und bekommt 90 % frei, egal was in der Team-Tabelle steht", () => {
    const gs = fixture("neu");
    for (const id of ["M-M", "K-2", "K-3"]) {
      expect(startVertrauenAusIdentitaet(gs, id)).toBe(5);
      const f = resolveVorstandFreigabe(gs, id);
      expect(f.vertrauen).toBe(5);
      expect(f.anteil).toBe(0.9);
    }
  });
  it("Rueckweg alt: wieder das Vertrauen aus der Team-Tabelle (3 gibt 80 %, 9 gibt 100 %)", () => {
    const gs = fixture("alt");
    expect(resolveVorstandFreigabe(gs, "M-M").anteil).toBe(0.8);
    expect(resolveVorstandFreigabe(gs, "K-2").anteil).toBe(1);
    expect(resolveVorstandFreigabe(gs, "K-3").anteil).toBe(0.8);
  });
});
