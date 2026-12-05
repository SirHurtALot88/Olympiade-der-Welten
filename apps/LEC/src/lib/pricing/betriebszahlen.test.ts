import { describe, expect, it } from "vitest";
import { YEAR_FACTS, feeYearChecks, yearMetrics } from "./betriebszahlen";
import { DEFAULT_COST_SETTINGS } from "./costSettings";

const f = (y: number) => YEAR_FACTS.find((x) => x.year === y)!;

describe("yearMetrics", () => {
  it("rechnet Warenkorb, Artikel je Bestellung und Quoten aus den genannten Zahlen", () => {
    const m = yearMetrics(f(2025));
    expect(m.basket).toBeCloseTo(23093.02 / 1944, 6);
    expect(m.itemsPerOrder).toBeCloseTo(3055 / 1944, 6);
    expect(m.purchaseAvg).toBeCloseTo(8656 / 968, 6);
    expect(m.purchaseQuote).toBeCloseTo(8656 / 24135.12, 6);
    expect(m.packagingPerOrder).toBeCloseTo(2870 / 1944, 6);
    expect(m.rest).toBeCloseTo(24135.12 - 7993.22 - 8656 - 2870, 6);
  });
  it("laesst fehlende Zahlen leer statt zu raten", () => {
    const m = yearMetrics(f(2022));
    expect(m.itemsPerOrder).toBeNull();
    expect(m.purchaseQuote).toBeNull();
    expect(m.rest).toBeNull();
    expect(yearMetrics(f(2026)).rest).toBeNull(); // eBay-Verkaufskosten 2026 fehlen noch
  });
  it("kuerzt den Umsatz 2026 auf den Einkaufszeitraum (bis 31.10.)", () => {
    expect(yearMetrics(f(2026)).purchaseQuote).toBeCloseTo(8061 / ((23448.7 * 304) / 318), 6);
  });
});

describe("Verpackung 2026: Zaehler und Nenner mit demselben Stichtag (14.10.)", () => {
  it("2.344,02 € Verpackung und Transport bis 14.10. / Bestellungen bis 14.10. = 1,57 € je Bestellung, 11,1 % vom Umsatz", () => {
    const m = yearMetrics(f(2026));
    // Bestellungen 1.658 und Umsatz 23.448,70 € laufen bis 14.11. (318 Tage), die Verpackung nur bis 14.10. (287 Tage)
    const orders = (1658 * 287) / 318;
    const revenue = (23448.7 * 287) / 318;
    expect(m.packagingPerOrder).toBeCloseTo(2344.02 / orders, 6);
    expect(m.packagingPerOrder!).toBeCloseTo(1.57, 2);
    expect(m.packagingQuote).toBeCloseTo(2344.02 / revenue, 6);
    expect(m.packagingQuote!).toBeCloseTo(0.111, 3);
  });
  it("andere Jahre bleiben unveraendert (kein Stichtag)", () => {
    expect(yearMetrics(f(2025)).packagingQuote).toBeCloseTo(2870 / 24135.12, 6);
  });
});

describe("feeYearChecks", () => {
  it("Modell plus Shop-Abo liegt 2024 und 2025 innerhalb von etwa einem Prozentpunkt des eBay-Werts", () => {
    const checks = feeYearChecks(YEAR_FACTS, DEFAULT_COST_SETTINGS);
    expect(checks.map((c) => c.year)).toEqual([2024, 2025]);
    for (const c of checks) {
      expect(c.modelTotal).toBeCloseTo(c.modelFees + 1140, 6);
      expect(Math.abs(c.diff) / c.revenue).toBeLessThan(0.012);
    }
  });
});

describe("Netto-Sicht ab 2027", () => {
  it("rechnet Umsatz, Gebuehren und Einkauf ohne Umsatzsteuer, Verpackung und Versand unveraendert", async () => {
    const { YEAR_FACTS, yearNetto, feeYearChecks } = await import("./betriebszahlen");
    const { REGEL_UST, ustAnteil } = await import("../tax/regime");
    const { DEFAULT_COST_SETTINGS } = await import("./costSettings");
    const f = YEAR_FACTS.find((x) => x.year === 2025)!;
    const a = ustAnteil(REGEL_UST);
    const n = yearNetto(f, REGEL_UST)!;
    expect(n.revenueNetto).toBeCloseTo(f.revenueEbay! * (1 - a), 8);
    expect(n.ebayCostsNetto).toBeCloseTo(f.ebayCosts! * (1 - a), 8);
    expect(n.purchaseNetto).toBeCloseTo(f.purchaseSum! * (1 - 0.5 * a), 8);
    expect(n.restNetto).toBeCloseTo(n.revenueNetto! - n.ebayCostsNetto! - n.purchaseNetto! - f.packagingShipping!, 8);
    expect(yearNetto(f, null)).toBeNull();
    const c = feeYearChecks(YEAR_FACTS, DEFAULT_COST_SETTINGS).find((x) => x.year === 2025)!;
    expect(c.modelTotalNetto).not.toBeNull();
    expect(c.modelTotalNetto!).toBeLessThan(c.modelTotal);
  });
});
