import { describe, expect, it } from "vitest";

import { EINBLENDUNG_LEER, anliegenFuer, ergaenze, leseEinblendungMerker } from "@/lib/assistent/einblendung";
import type { GameState } from "@/lib/data/olyDataTypes";

describe("Assistentin als Einblendung", () => {
  it("bietet in Spielen ohne Saisonkalender nichts an", () => {
    const alt = { season: { id: "season-1", matchdayIds: [] }, seasonState: {}, matchdayState: {}, teams: [], players: [], rosters: [] } as unknown as GameState;
    expect(anliegenFuer(alt, "T1")).toEqual([]);
  });

  it("liest einen kaputten oder leeren Merker als leer", () => {
    expect(leseEinblendungMerker(null)).toEqual(EINBLENDUNG_LEER);
    expect(leseEinblendungMerker("{")).toEqual(EINBLENDUNG_LEER);
    expect(leseEinblendungMerker('{"zu":true,"gesehen":["a",1]}')).toEqual({ zu: true, gesehen: ["a"], abgetan: [] });
  });

  it("merkt Schlüssel einmal und begrenzt die Liste", () => {
    expect(ergaenze(["a"], ["a", "b"])).toEqual(["a", "b"]);
    expect(ergaenze(Array.from({ length: 80 }, (_, i) => `s${i}`), ["neu"])).toHaveLength(80);
  });
});
