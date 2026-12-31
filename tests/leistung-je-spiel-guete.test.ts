import { describe, expect, it } from "vitest";

import { SPIEL_GUETE, gueteAusSpiel } from "@/lib/training/leistung-je-spiel-guete";

describe("Guete eines einzelnen Einsatzes (31.12.)", () => {
  it("ein schwaches Spiel bringt nur wenig, ein starkes deutlich mehr als ein normales", () => {
    const normal = gueteAusSpiel(50, 99, 50);
    expect(normal).toBeCloseTo(SPIEL_GUETE.skala, 5);
    expect(gueteAusSpiel(200, 238, 20)).toBeCloseTo(SPIEL_GUETE.min * SPIEL_GUETE.skala, 5);
    expect(gueteAusSpiel(6, 160, 35)).toBeGreaterThan(1.7 * normal);
  });

  it("wer schwach ist, aber wie erwartet spielt, wird nicht auf das Minimum gedrueckt", () => {
    expect(gueteAusSpiel(150, 200, 150)).toBeGreaterThan(0.6);
    expect(gueteAusSpiel(150, 200, 20)).toBeLessThan(0.2);
  });
});
