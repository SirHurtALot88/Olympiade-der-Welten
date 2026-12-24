import { describe, expect, it } from "vitest";

import { stufeFuer, stufenFarbe } from "@/lib/foundation/stufen-farbe";
import { POTENZIAL_GRENZEN_7, POTENZIAL_SCHWELLEN, potenzialFarbKlasse } from "@/lib/scouting/potenzial-farbe";

describe("Potenzial-Farbe (24.12.): feste Grenzen, Blau > Grün > Gelb > Orange > Rot", () => {
  it("Grün ist mindestens 8 Punkte breit, 83–100 (Mitte 91,5) ist blau", () => {
    expect(POTENZIAL_GRENZEN_7[0]! - POTENZIAL_GRENZEN_7[2]!).toBeGreaterThanOrEqual(8);
    expect(potenzialFarbKlasse(91.5)).toBe("sf-blau");
    expect([87.5, 80, 70, 55, 40].map(potenzialFarbKlasse)).toEqual(["sf-gruen", "sf-gruen", "sf-gelb", "sf-orange", "sf-rot"]);
    expect(potenzialFarbKlasse(null)).toBe("");
  });

  it("Listen (Draft-Brett) und Kästchen (Mappe) färben gleich", () => {
    for (let x = 30; x <= 100; x += 0.5) {
      expect(stufenFarbe(x, POTENZIAL_SCHWELLEN)).toBe(stufeFuer({ wert: x, skala: "fest", grenzen: POTENZIAL_GRENZEN_7 })!.farbe);
    }
  });
});
