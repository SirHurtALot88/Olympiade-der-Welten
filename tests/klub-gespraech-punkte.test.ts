import { leiheHilft } from "@/lib/klub/klub-wille";
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { postenPunkte } from "@/lib/klub/klub-gespraech-punkte";
import { kandidaten } from "@/lib/klub/klub-gespraech";
import { berichtNutzen } from "@/lib/klub/klub-handel-bewertung";

function spielstand(stufe: number | null): GameState {
  return {
    season: { id: "season-1", currentMatchday: 3, matchdayIds: [] },
    matchdayState: { matchdayId: "md3" },
    players: [{ id: "p1", name: "Eins", marketValue: 43.7, disciplineRatings: {} }],
    rosters: [{ id: "r1", teamId: "T-G", playerId: "p1", salary: 2, contractLength: 3 }],
    disciplines: [],
    teams: ["H-T", "T-G"].map((teamId) => ({ teamId, name: teamId, cash: 20, humanControlled: teamId === "T-G" })),
    teamIdentities: [],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      schedule: [],
      transferWishlist: stufe == null ? [] : [{ teamId: "H-T", playerId: "p1", ki: { stufe } }],
    },
  } as unknown as GameState;
}

const recht = { art: "vorkaufsrecht", playerId: "p1" } as const;

describe("Klubgespräch: Punkte je Posten", () => {
  it("will der KI-Klub den Spieler nicht, liegt der Posten gar nicht zur Wahl", () => {
    for (const stufe of [null, 1]) {
      expect(kandidaten(spielstand(stufe), "T-G", "H-T").gebe.some((k) => k.posten.art === "vorkaufsrecht")).toBe(false);
    }
    expect(kandidaten(spielstand(2), "T-G", "H-T").gebe.some((k) => k.posten.art === "vorkaufsrecht")).toBe(true);
  });

  it("Bericht: Wunschziel 3, interessiert 2, sonst nichts", () => {
    for (const [stufe, punkte] of [[3, 3], [2, 2], [1, 0], [null, 0]] as const) {
      const gs = spielstand(stufe);
      gs.rosters = [{ ...gs.rosters[0]!, teamId: "X-X" }];
      gs.seasonState.scoutIntelByTeamId = { "T-G": [{ playerId: "p1", certainty: 80 }] } as never;
      expect(berichtNutzen(gs, "T-G", "H-T", "p1")).toBe(punkte);
    }
  });

  it("will er ihn, sind es ganze Punkte in Grün (nie Nachkommastellen, sonst verrät sich der Marktwert)", () => {
    const wert = postenPunkte(spielstand(3), "T-G", "H-T", recht, "gebe")!;
    expect(wert.farbe).toBe("gruen");
    expect(wert.punkte).toBeGreaterThan(0);
    expect(Number.isInteger(wert.punkte)).toBe(true);
  });
});

describe("Leihe: nur wo er hilft", () => {
  const stand = (meine: number) =>
    ({
      players: [{ id: "leih", disciplineRatings: { fechten: meine } }, ...[50, 60, 70].map((w, i) => ({ id: `k${i}`, disciplineRatings: { fechten: w } }))],
      rosters: [0, 1, 2].map((i) => ({ teamId: "A", playerId: `k${i}` })),
    }) as never;
  it("nennt den Rang unter den besten drei, sonst nichts", () => {
    expect(leiheHilft(stand(80), "A", "leih")).toEqual({ disziplinId: "fechten", rang: 1 });
    expect(leiheHilft(stand(55), "A", "leih")).toEqual({ disziplinId: "fechten", rang: 3 });
    expect(leiheHilft(stand(40), "A", "leih")).toBeNull();
  });
});
