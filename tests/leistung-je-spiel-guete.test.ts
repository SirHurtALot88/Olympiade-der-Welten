import { describe, expect, it } from "vitest";

import { SPIEL_GUETE, gueteAusSpiel } from "@/lib/training/leistung-je-spiel-guete";

describe("Guete eines einzelnen Einsatzes (31.12.)", () => {
  it("zaehlt nur der Platz im Feld: letzter wenig, Mitte normal, erster viel", () => {
    expect(gueteAusSpiel(50, 99)).toBeCloseTo(SPIEL_GUETE.skala, 5);
    expect(gueteAusSpiel(99, 99)).toBeCloseTo(0.1 * SPIEL_GUETE.skala, 5);
    expect(gueteAusSpiel(1, 99)).toBeCloseTo(1.9 * SPIEL_GUETE.skala, 5);
  });
});
