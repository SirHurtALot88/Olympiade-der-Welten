import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueAttributSaisons } from "@/lib/foundation/spielerprofil-attribut-saisons";
import { playerGeneratorAttributeKeys } from "@/lib/player-generator/official-discipline-weights";

const alle = (w: number) => playerGeneratorAttributeKeys.map(() => w);
const sheet = (w: number) => Object.fromEntries(playerGeneratorAttributeKeys.map((k) => [k, w]));

const stand = {
  season: { id: "season-3" },
  players: [{ id: "p", attributeSheetStats: sheet(60) }],
  seasonState: {
    seasonSnapshots: [
      { seasonId: "season-2" },
      { seasonId: "season-1", attributStaende: { version: 1, ende: { p: alle(52) }, start: { p: alle(50) } } },
    ],
  },
} as unknown as GameState;

describe("baueAttributSaisons", () => {
  it("liefert Start, je Saisonende und heute in Reihenfolge", () => {
    const spalten = baueAttributSaisons(stand, "p");
    expect(spalten.map((s) => s.titel)).toEqual(["Start S1", "Ende S1", "Ende S2", "S3 heute"]);
    expect(spalten.map((s) => s.schnitt)).toEqual([50, 52, null, 60]);
  });

  it("zeigt fehlende Saisons als fehlend, nicht als 0", () => {
    expect(baueAttributSaisons(stand, "p")[2]!.werte.power).toBeNull();
  });
});
