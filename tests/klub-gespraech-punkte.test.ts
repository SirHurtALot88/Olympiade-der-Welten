import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { postenPunkte } from "@/lib/klub/klub-gespraech-punkte";
import { postenWert } from "@/lib/klub/klub-handel-bewertung";

function spielstand(stufe: number | null, regel = true): GameState {
  return {
    season: { id: "season-1", currentMatchday: 3, matchdayIds: [] },
    matchdayState: { matchdayId: "md3" },
    players: [{ id: "p1", name: "Eins", marketValue: 43.7, disciplineRatings: {} }],
    rosters: [{ id: "r1", teamId: "T-G", playerId: "p1", salary: 2, contractLength: 3 }],
    teams: ["H-T", "T-G"].map((teamId) => ({ teamId, name: teamId, cash: 20, humanControlled: teamId === "T-G" })),
    teamIdentities: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      schedule: [],
      ...(regel ? { klubNutzen: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } : {}),
      transferWishlist: stufe == null ? [] : [{ teamId: "H-T", playerId: "p1", ki: { stufe } }],
    },
  } as unknown as GameState;
}

const recht = { art: "vorkaufsrecht", playerId: "p1" } as const;

describe("Klubgespräch: Punkte je Posten", () => {
  it("will der KI-Klub den Spieler nicht, sind es 0 Punkte und er zahlt nichts dafür", () => {
    for (const stufe of [null, 1]) {
      const gs = spielstand(stufe);
      expect(postenPunkte(gs, "T-G", "H-T", recht, "gebe")?.punkte).toBe(0);
      expect(postenWert(gs, "T-G", "H-T", recht, "gebe").nutzen).toBe(0);
    }
  });

  it("laufendes Spiel ohne Regel: die KI gibt noch etwas, also nie „0 / nichts“", () => {
    const gs = spielstand(null, false);
    expect(postenWert(gs, "T-G", "H-T", recht, "gebe").nutzen).toBeGreaterThan(0);
    expect(postenPunkte(gs, "T-G", "H-T", recht, "gebe")).toMatchObject({ wenig: true });
  });

  it("will er ihn, sind es ganze Punkte in Grün (nie Nachkommastellen, sonst verrät sich der Marktwert)", () => {
    const wert = postenPunkte(spielstand(3), "T-G", "H-T", recht, "gebe")!;
    expect(wert.farbe).toBe("gruen");
    expect(wert.punkte).toBeGreaterThan(0);
    expect(Number.isInteger(wert.punkte)).toBe(true);
  });
});
