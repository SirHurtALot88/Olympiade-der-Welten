import { describe, expect, it } from "vitest";

import { marktwertSpanneDerSaison, type MarktwertSicht } from "@/lib/foundation/spielerprofil-marktwert";

const sicht: MarktwertSicht = { playerId: "player-1", spanne: { von: 15.7, bis: 34.1, exakt: false }, stufe: 0, alter: 30 };

describe("Marktwert je Saison im Spielerprofil unter Scouting-Nebel", () => {
  it("zeigt in der laufenden Saison dieselbe Spanne wie oben, nie eine einzelne Zahl", () => {
    expect(marktwertSpanneDerSaison(sicht, 15.7, true)).toEqual(sicht.spanne);
  });

  it("zeigt auch für frühere Saisons eine Spanne, in der der festgehaltene Wert liegt", () => {
    const spanne = marktwertSpanneDerSaison(sicht, 24, false)!;
    expect(spanne.exakt).toBe(false);
    expect(spanne.von).toBeLessThan(24);
    expect(spanne.bis).toBeGreaterThan(24);
  });

  it("lässt die genaue Zahl bei eigenen Spielern und ohne Nebel-Regel", () => {
    expect(marktwertSpanneDerSaison({ ...sicht, spanne: { von: 24, bis: 24, exakt: true } }, 24, true)).toBeNull();
    expect(marktwertSpanneDerSaison({ ...sicht, spanne: null }, 24, false)).toBeNull();
  });
});
