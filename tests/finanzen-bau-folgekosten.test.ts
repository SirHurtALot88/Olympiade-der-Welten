import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bauFolgenDerSaison } from "@/lib/finance/bau-folgekosten";

// Chris (24.12.): laufende Bauten gehören in die Prognose — mit Unterhalt ab der Fertigstellung.
function spielstand(fertigPos: number): GameState {
  return {
    season: { id: "season-1" },
    matchdayState: { matchdayId: "matchday-1" },
    seasonState: {
      seasonId: "season-1",
      teamFacilities: {},
      gebaeudeBauten: {
        T: { training_center: { facilityId: "training_center", vonStufe: 0, zielStufe: 1, bauzeit: 1, startPos: 20, fertigPos, kosten: 8, variante: null, gestartetAm: "2026-12-24T00:00:00.000Z" } },
      },
    },
  } as unknown as GameState;
}

describe("bauFolgenDerSaison", () => {
  it("rechnet den Unterhalt eines neuen Gebäudes ab der Fertigstellung anteilig", () => {
    const folgen = bauFolgenDerSaison(spielstand(21), "T");
    expect(folgen.namen).toHaveLength(1);
    expect(folgen.upkeep).toBeGreaterThan(0);
    expect(folgen.upkeep).toBeLessThanOrEqual(0.8);
  });

  it("zählt nichts, wenn der Bau erst nach der Saison fertig wird", () => {
    expect(bauFolgenDerSaison(spielstand(99), "T")).toEqual({ upkeep: 0, income: 0, namen: [] });
  });
});
