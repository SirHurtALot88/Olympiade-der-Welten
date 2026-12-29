import fs from "node:fs";
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { friereAusblickEin } from "@/lib/zeitung/archiv";
import { AUSBLICK_TAGE, hatAusblick } from "@/lib/zeitung/ausblick";

const stand = (tage: number) => ({ season: { id: "season-1", matchdayIds: Array.from({ length: tage }, (_, i) => `md-${i + 1}`) }, seasonState: {}, disciplines: [] }) as unknown as GameState;

describe("Arenabote: Ausblick (Seite 2)", () => {
  it("erscheint nach Spieltag 5, 10, 15, 17 und 19 (Chris, 28.12.) und nie nach dem letzten", () => {
    expect(AUSBLICK_TAGE).toEqual([5, 10, 15, 17, 19]);
    expect([4, 5, 9, 10, 19, 20].map((nr) => hatAusblick(stand(20), nr))).toEqual([false, true, false, true, true, false]);
    expect(hatAusblick(stand(10), 10)).toBe(false);
  });

  it("friert ohne gewerteten Spieltag nichts ein", () => {
    expect(friereAusblickEin(stand(20), "save")).toEqual([]);
  });

  it("nennt nie Karten", () => {
    const code = fs.readFileSync("lib/zeitung/ausblick.ts", "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    const texte = code.match(/`[^`]*`|"[^"\n]*"/g) ?? [];
    expect(texte.filter((t) => !t.startsWith('"@/') && /karte|trumpf|joker/i.test(t))).toEqual([]);
  });
});
