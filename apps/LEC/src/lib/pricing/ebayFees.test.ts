import { describe, expect, it } from "vitest";
import { DEFAULT_COST_SETTINGS } from "./costSettings";
import {
  AD_SALES_SHARE,
  DEFAULT_AD_RATE,
  DEFAULT_EBAY_PROMO,
  effectiveAdRate,
  orderFee,
  promoApplies,
  promoEndMs,
  saleFees,
  windowFeeTotals,
  type FeeSale,
} from "./ebayFees";

const S = DEFAULT_COST_SETTINGS;
const PROMO = DEFAULT_EBAY_PROMO;

describe("Aktionsende 31.03.2027 23:59:59 Europe/Berlin (R12/F9)", () => {
  it("Sommerzeit: das Ende ist 21:59:59 UTC", () => {
    expect(new Date(promoEndMs(PROMO)!).toISOString()).toBe("2027-03-31T21:59:59.999Z");
  });
  it("gilt bis zur letzten Sekunde des 31.03. (Berliner Zeit), danach nicht mehr", () => {
    expect(promoApplies(PROMO, new Date("2027-03-31T21:59:59Z"))).toBe(true); // 23:59:59 in Berlin
    expect(promoApplies(PROMO, new Date("2027-03-31T22:00:00Z"))).toBe(false); // 00:00:00 am 01.04.
    expect(promoApplies(PROMO, new Date("2027-03-31T12:00:00Z"))).toBe(true);
  });
  it("Winterzeit: Ende am 15.01. = 22:59:59 UTC", () => {
    expect(new Date(promoEndMs({ ...PROMO, until: "2027-01-15" })!).toISOString()).toBe("2027-01-15T22:59:59.999Z");
  });
  it("ohne Enddatum gilt die Aktion immer, ohne Aktion nie", () => {
    expect(promoApplies({ ...PROMO, until: null }, new Date("2040-01-01"))).toBe(true);
    expect(promoApplies(null, new Date("2026-12-01"))).toBe(false);
  });
});

describe("Anzeigensatz: EINE Quelle", () => {
  it("Vorgabe aus der Messung: 9,96 % x 92 % = 9,2 %", () => {
    expect(DEFAULT_AD_RATE).toBeCloseTo(0.0996 * AD_SALES_SHARE, 2);
    expect(DEFAULT_AD_RATE).toBe(0.092);
  });
  it("Satz je Angebot (Prozent) geht vor dem globalen Satz und zaehlt nur auf den Anzeigen-Anteil", () => {
    expect(effectiveAdRate(10, 0.092)).toBeCloseTo(0.092, 10); // 10 % x 92 %
    expect(effectiveAdRate(5, 0.092)).toBeCloseTo(0.046, 10);
    expect(effectiveAdRate(null, 0.092)).toBe(0.092);
    expect(effectiveAdRate(undefined, 0.07)).toBe(0.07);
  });
});

describe("orderFee: Aktion nach Bestelldatum", () => {
  it("Aktion brutto im Kleinunternehmer-Jahr, netto ab 2027", () => {
    expect(orderFee(4.99, S, new Date("2026-12-05T10:00:00Z"), PROMO).fee).toBeCloseTo((0.1 + 4.99 * 0.049) * 1.19, 8);
    expect(orderFee(4.99, S, new Date("2027-02-05T10:00:00Z"), PROMO).fee).toBeCloseTo(0.1 + 4.99 * 0.049, 8);
  });
});

describe("saleFees: Festbetrag einmal je Bestellung", () => {
  const at = new Date("2027-05-10T10:00:00Z"); // nach der Aktion: 0,45 € + 11 %
  const line = (orderRef: string | null, qty: number, unitPrice: number, key = "a"): FeeSale => ({ key, soldAt: at, qty, unitPrice, orderRef, adRate: 0.092 });

  it("zwei Positionen derselben Bestellung teilen EINEN Festbetrag nach Umsatzanteil", () => {
    const sales = [line("B1", 1, 6), line("B1", 1, 4, "b")];
    const [f1, f2] = saleFees(sales, S, PROMO);
    const commission = 0.45 + 10 * 0.11 * 1.19; // 1,759
    const ads = (x: number) => x * 0.092 * 1.19;
    expect(f1).toBeCloseTo(commission * 0.6 + ads(6), 8);
    expect(f2).toBeCloseTo(commission * 0.4 + ads(4), 8);
    expect(f1 + f2).toBeCloseTo(commission + ads(10), 8);
  });
  it("zwei getrennte Bestellungen zahlen den Festbetrag zweimal", () => {
    const one = saleFees([line("B1", 1, 5), line("B1", 1, 5)], S, PROMO).reduce((a, b) => a + b, 0);
    const two = saleFees([line("B1", 1, 5), line("B2", 1, 5)], S, PROMO).reduce((a, b) => a + b, 0);
    expect(two - one).toBeCloseTo(0.45, 8);
  });
  it("Aktion nach Datum: im Dezember 2026 gilt 0,10 € + 4,9 %", () => {
    const [f] = saleFees([{ ...line("B1", 1, 5), soldAt: new Date("2026-12-05T10:00:00Z") }], S, PROMO);
    expect(f).toBeCloseTo((0.1 + 5 * 0.049) * 1.19 + 5 * 0.092 * 1.19, 8);
  });
});

describe("windowFeeTotals: ein Verkauf zaehlt in jedem Fenster, das nicht nach ihm beginnt", () => {
  it("summiert je Fenster und Artikel", () => {
    const sales = [
      { key: "a", soldAt: new Date("2026-12-01T10:00:00Z") },
      { key: "a", soldAt: new Date("2026-09-01T10:00:00Z") },
      { key: "b", soldAt: new Date("2026-12-02T10:00:00Z") },
    ];
    const fees = [1, 2, 4];
    const windows = [
      { window: "30" as const, windowFrom: new Date("2026-11-05T00:00:00Z") },
      { window: "365" as const, windowFrom: new Date("2025-12-05T00:00:00Z") },
    ];
    const t = windowFeeTotals(windows, sales, fees);
    expect(t.get("30")!.get("a")).toBe(1);
    expect(t.get("30")!.get("b")).toBe(4);
    expect(t.get("365")!.get("a")).toBe(3);
  });
});
