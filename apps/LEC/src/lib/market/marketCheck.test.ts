import { describe, expect, it } from "vitest";
import { activeOverride, overrideHint, assessVolatility, priceMove } from "./marketCheck";
import type { LatestQuote } from "../dashboard/marketComparison";

const q = (o: Partial<LatestQuote>): LatestQuote => ({ priceFrom: 1.2, priceTrend: 1.2, priceAvg30: 1.15, priceAvg7: 1.1, priceAvg1: 1.2, available: 10, fetchedAt: new Date(), ...o });

describe("assessVolatility", () => {
  it("Clorless: ab 0,20 und Ø 1 Tag 0,51 gegen Mitte 1,13 beim 3er-Pack -> unsicher", () => {
    const v = assessVolatility(q({ priceFrom: 0.2, priceAvg1: 0.51, priceTrend: 1.3, priceAvg7: 1.08, priceAvg30: 1.13 }), 3);
    expect(v?.text).toMatch(/0,20 €/);
    expect(v?.text).toMatch(/Ø 1 Tag 0,51 €/);
  });
  it("stimmige Werte -> keine Marke", () => {
    expect(assessVolatility(q({}), 1)).toBeNull();
  });
  it("Pfennig-Abweichung bei einer billigen Karte zählt nicht", () => {
    expect(assessVolatility(q({ priceFrom: 0.05, priceTrend: 0.5, priceAvg7: 0.5, priceAvg30: 0.5, priceAvg1: 0.5 }), 1)).toBeNull();
  });
  it("mehrdeutig -> keine Marke", () => {
    expect(assessVolatility(q({ priceFrom: 0.1, matchQuality: "mehrdeutig" }), 3)).toBeNull();
  });
});

describe("priceMove", () => {
  it("Trend 30 % über Ø 30 Tage bei 5 € -> hoch", () => {
    expect(priceMove(q({ priceTrend: 6.5, priceAvg30: 5 }), 1)?.dir).toBe("up");
  });
  it("unter 25 % -> keine Bewegung", () => {
    expect(priceMove(q({ priceTrend: 5.5, priceAvg30: 5 }), 1)).toBeNull();
  });
  it("billige Karte -> keine Meldung", () => {
    expect(priceMove(q({ priceTrend: 1.5, priceAvg30: 1 }), 1)).toBeNull();
  });
});

describe("activeOverride", () => {
  const at = new Date("2026-11-20T12:00:00Z");
  it("gilt 180 Tage", () => {
    expect(activeOverride(4.5, at, new Date("2027-05-10T12:00:00Z"))?.value).toBe(4.5);
    expect(activeOverride(4.5, at, new Date("2027-05-20T12:00:00Z"))).toBeNull();
  });
  it("ohne Wert null", () => {
    expect(activeOverride(null, at)).toBeNull();
  });
});

describe("overrideHint", () => {
  const at = new Date("2026-11-01T12:00:00Z");
  it("kein Hinweis vor 30 Tagen", () => {
    expect(overrideHint(4, at, 2, new Date("2026-11-20T12:00:00Z"))).toBeNull();
  });
  it("kein Hinweis bei weniger als 10 % Abweichung", () => {
    expect(overrideHint(4, at, 4.2, new Date("2026-12-10T12:00:00Z"))).toBeNull();
  });
  it("Hinweis ab 30 Tagen und 10 % Abweichung, mit Richtung", () => {
    expect(overrideHint(4, at, 3, new Date("2026-12-10T12:00:00Z"))).toBe("Handwert seit 39 Tagen, die Preisliste liegt inzwischen 25 % darunter: prüfen?");
    expect(overrideHint(4, at, 5, new Date("2026-12-10T12:00:00Z"))).toContain("25 % darüber");
  });
  it("ohne Preislistenwert kein Hinweis", () => {
    expect(overrideHint(4, at, null, new Date("2026-12-10T12:00:00Z"))).toBeNull();
  });
});
