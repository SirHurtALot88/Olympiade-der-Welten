import { describe, expect, it } from "vitest";
import { applyStaleDiscount, staleBasisTage, staleDiscountPct } from "./staleDecay";

describe("Ladenhüter-Abschlag", () => {
  it("erst ab 180 Tagen (Vorstufe bald Ladenhüter, gleiche Schwelle wie Preis senken), in 5-%-Schritten, höchstens 30 %", () => {
    expect(staleDiscountPct(179, 3)).toBe(0);
    expect(staleDiscountPct(180, 3)).toBeCloseTo(0.05);
    expect(staleDiscountPct(210, 3)).toBeCloseTo(0.1);
    expect(staleDiscountPct(1000, 3)).toBeCloseTo(0.3);
  });
  it("kein Abschlag ohne Bestand oder ohne bekannten Verkauf", () => {
    expect(staleDiscountPct(400, 0)).toBe(0);
    expect(staleDiscountPct(null, 5)).toBe(0);
  });
  it("sinkt, aber nicht unter die Kostendeckung", () => {
    expect(applyStaleDiscount({ min: 20, opt: 25 }, 0.1, 10)).toEqual({ min: 18, opt: 22.5 });
    const t = applyStaleDiscount({ min: 20, opt: 25 }, 0.3, 17);
    expect(t.min).toBe(17);
    expect(t.opt).toBeCloseTo(17.5);
  });
  it("Untergrenze über dem Ziel: Ziel bleibt", () => {
    expect(applyStaleDiscount({ min: 6, opt: 7 }, 0.3, 9)).toEqual({ min: 6, opt: 7 });
  });
});

describe("Basis der Tage (Chris 30.12.2026): nie verkaufte Karten zählen ab dem Einstellen", () => {
  it("mit Verkaufsdatum: Tage seit dem Verkauf", () => {
    expect(staleBasisTage({ lastSoldDays: 200, qtyAll: 3, listedDays: 500 })).toEqual({ tage: 200, seitEinstellen: false });
  });
  it("nie verkauft (kein Datum, keine Stückzahl): Tage seit dem Einstellen", () => {
    expect(staleBasisTage({ lastSoldDays: null, qtyAll: 0, listedDays: 300 })).toEqual({ tage: 300, seitEinstellen: true });
    expect(staleDiscountPct(300, 2)).toBeCloseTo(0.25);
  });
  it("Stückzahlen ohne Datum zählen nicht als nie verkauft; ohne Einstelldatum kein Abschlag", () => {
    expect(staleBasisTage({ lastSoldDays: null, qtyAll: 2, listedDays: 300 }).tage).toBeNull();
    expect(staleBasisTage({ lastSoldDays: null, qtyAll: 0, listedDays: null }).tage).toBeNull();
  });
});
