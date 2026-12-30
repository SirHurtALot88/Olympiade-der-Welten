import { describe, expect, it } from "vitest";

import { gewerteteSpieltage, NACHTRAG_REGELN, schalteRegelnEin } from "@/scripts/regel-einschalten";
import type { GameState } from "@/lib/data/olyDataTypes";

function spielstand(gewertet: string[] = []): GameState {
  const altStempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] };
  return {
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
      charakterAnweisungen: altStempel,
      leidenBehandlung: altStempel,
    },
    scenarioMeta: { gameMode: "battle" },
  } as unknown as GameState;
}

describe("Regel nachtraeglich einschalten", () => {
  it("setzt vor Spieltag 1 den Stempel wie beim neuen Spiel und laesst die uebrigen stehen", () => {
    const vorher = spielstand();
    const nachher = schalteRegelnEin(vorher, ["charakter"]);
    expect(nachher.seasonState.charakterAnweisungen).toEqual({
      seasonId: "season-1",
      wechsel: [{ ab: null, format: "neu" }],
      ursprung: "neu",
      neun: true,
      // Ein neues Spiel bekommt seit dem 30.12. auch die Marke fuer die neun Charakterwerte (charakter-anweisungen.ts).
      neun: true,
      neun: true,
    });
    expect(nachher.seasonState.leidenBehandlung).toBe(vorher.seasonState.leidenBehandlung);
    expect(vorher.seasonState.charakterAnweisungen?.wechsel[0].format).toBe("alt");
  });

  it("kennt jede genannte Regel und schreibt ihr Feld", () => {
    const nachher = schalteRegelnEin(spielstand(), Object.keys(NACHTRAG_REGELN));
    for (const regel of Object.values(NACHTRAG_REGELN)) {
      expect((nachher.seasonState as unknown as Record<string, { ursprung?: string }>)[regel.feld]?.ursprung).toBe("neu");
    }
  });

  it("lehnt ab, sobald ein Spieltag gewertet ist, und bei unbekannter Regel", () => {
    expect(gewerteteSpieltage(spielstand(["md-1"]))).toBe(1);
    expect(() => schalteRegelnEin(spielstand(["md-1"]), ["charakter"])).toThrow(/gewertet/);
    expect(() => schalteRegelnEin(spielstand(), ["gibt-es-nicht"])).toThrow(/Unbekannte Regel/);
  });
});
