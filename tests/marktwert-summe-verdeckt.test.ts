import { describe, expect, it } from "vitest";

import { marktwertSummeVerdeckt } from "@/lib/marktwert/marktwert-anzeige";

describe("Kaderwert fremder Teams", () => {
  const spanne = { von: 10, bis: 20, exakt: false };

  it("viele Spieler: deutlich enger als die addierten Ränder, symmetrisch um die sichtbare Mitte", () => {
    const summe = marktwertSummeVerdeckt(Array.from({ length: 16 }, () => spanne))!;
    expect(summe).toEqual({ von: 210, bis: 270, exakt: false });
  });

  it("nie weiter als die addierten Ränder; ohne verdeckten Spieler gibt es keine Spanne", () => {
    expect(marktwertSummeVerdeckt([spanne, { von: 5, bis: 5, exakt: true }])).toEqual({ von: 15, bis: 25, exakt: false });
    expect(marktwertSummeVerdeckt([{ von: 5, bis: 5, exakt: true }])).toBeNull();
  });
});
