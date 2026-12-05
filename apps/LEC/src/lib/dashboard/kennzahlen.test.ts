import { describe, expect, it } from "vitest";
import { capitalByGroup, daysToFirstSale, lagerKapital, outOfStock, priceEffects, saleVsMarket } from "./kennzahlen";

const d = (s: string) => new Date(`${s}T12:00:00Z`);

describe("saleVsMarket", () => {
  const hist = [
    { at: d("2026-11-01"), priceAvg7: 10, priceTrend: 9 },
    { at: d("2026-11-10"), priceAvg7: null, priceTrend: 12 },
  ];
  it("nimmt den letzten Marktstand vor dem Verkauf und rechnet die Abweichung", () => {
    const r = saleVsMarket([{ soldAt: d("2026-11-03"), qty: 2, unitPrice: 8 }, { soldAt: d("2026-11-11"), qty: 1, unitPrice: 12 }], hist);
    expect(r.matched).toBe(2);
    expect(r.rows[0].market).toBe(10);
    expect(r.rows[0].diffPct).toBeCloseTo(-20);
    expect(r.rows[1].market).toBe(12);
    expect(r.leftOnTable).toBeCloseTo(4); // 2 x 2 EUR unter Markt
    expect(r.avgDiffPct).toBeCloseTo((-20 * 2 + 0) / 3);
  });
  it("ignoriert Verkaeufe ohne Marktstand in den 14 Tagen davor", () => {
    const r = saleVsMarket([{ soldAt: d("2026-10-20"), qty: 1, unitPrice: 5 }, { soldAt: d("2026-12-30"), qty: 1, unitPrice: 5 }], hist);
    expect(r.matched).toBe(0);
    expect(r.total).toBe(2);
    expect(r.avgDiffPct).toBeNull();
  });
});

describe("saleVsMarket mit Packung und Zustand (F5)", () => {
  it("vergleicht den Stückpreis eines 3er-Packs mit dem Marktwert je Karte", () => {
    // Pack 4,99 € für 3 Karten = 1,66 €/Karte gegen Markt 0,50 € je Karte (Marktwert-Referenz 1,50 € fürs Pack)
    const h = [{ at: d("2026-11-01"), priceAvg7: 0.5, priceTrend: 0.5 }];
    const r = saleVsMarket([{ soldAt: d("2026-11-03"), qty: 1, unitPrice: 4.99 }], h, 14, { packQty: 3 });
    expect(r.rows[0].market).toBeCloseTo(1.5);
    expect(r.rows[0].diffPct).toBeCloseTo(232.7, 0);
  });
  it("rechnet den Marktwert mit dem Zustandsfaktor herunter", () => {
    const h = [{ at: d("2026-11-01"), priceAvg7: 10, priceTrend: 10 }];
    const r = saleVsMarket([{ soldAt: d("2026-11-03"), qty: 1, unitPrice: 8.5 }], h, 14, { conditionFactor: 0.85 });
    expect(r.rows[0].market).toBeCloseTo(8.5);
    expect(r.rows[0].diffPct).toBeCloseTo(0);
  });
});

describe("lagerKapital", () => {
  it("Summe = gelistet + nicht gelistet, davon Marktwert-Schätzung", () => {
    const k = lagerKapital([
      { active: true, stock: 2, ek: 5, currentEk: null, listingVk: 9 },
      { active: true, stock: 3, ek: 0, currentEk: null, listingVk: null, market: { value: 2 } },
      { active: true, stock: 4, ek: 0, currentEk: null, listingVk: 5 },
      { active: false, stock: 9, ek: 9, currentEk: null, listingVk: 9 },
    ]);
    expect(k.gelistet).toBe(10);
    expect(k.nichtGelistet).toBe(6);
    expect(k.total).toBe(16);
    expect(k.davonMarktwert).toBe(6);
    expect(k.ohneWertStueck).toBe(4);
  });
});

describe("priceEffects", () => {
  const now = d("2026-11-14");
  it("erkennt schnelleren Absatz nach einer Senkung", () => {
    const sales = [d("2026-09-20"), d("2026-10-05"), d("2026-10-06"), d("2026-10-08"), d("2026-10-12")].map((s) => ({ soldAt: s, qty: 1, unitPrice: 5 }));
    const eff = priceEffects([{ at: d("2026-09-30"), before: 8, after: 5 }, { at: d("2026-08-01"), before: 8, after: 8.5 }], sales, now);
    expect(eff).toHaveLength(1);
    expect(eff[0].unitsBefore).toBe(1);
    expect(eff[0].unitsAfter).toBe(4);
    expect(eff[0].verdict).toBe("schneller");
  });
  it("ignoriert kleine Aenderungen und solche ohne 14 Tage Nachlauf", () => {
    expect(priceEffects([{ at: d("2026-11-01"), before: 8, after: 5 }], [], now)).toHaveLength(0);
    expect(priceEffects([{ at: d("2026-09-01"), before: 8, after: 8.4 }], [], now)).toHaveLength(0);
  });
  it("sagt zu wenig Daten bei weniger als zwei Verkaeufen", () => {
    const eff = priceEffects([{ at: d("2026-09-01"), before: 8, after: 5 }], [{ soldAt: d("2026-10-01"), qty: 1, unitPrice: 5 }], now);
    expect(eff[0].verdict).toBe("zu_wenig_daten");
  });
});

describe("outOfStock", () => {
  const now = d("2026-11-14");
  it("zaehlt Tage mit Bestand 0 und schaetzt verpasste Verkaeufe", () => {
    const moves = [
      { at: d("2026-10-01"), before: 2, after: 0 },
      { at: d("2026-10-21"), before: 0, after: 3 },
    ];
    const sales = [d("2026-08-01"), d("2026-09-01")].map((s) => ({ soldAt: s, qty: 1, unitPrice: 5 }));
    const r = outOfStock(moves, 3, sales, d("2026-07-01"), now, 365);
    expect(r.daysOut).toBeCloseTo(20, 0);
    expect(r.daysIn + r.daysOut).toBeCloseTo(136, 0);
    expect(r.perMonthInStock).not.toBeNull();
    expect(r.missedUnits).toBeGreaterThan(0);
  });
  it("beginnt das Fenster erst bei der Erfassung und nimmt ohne Bewegung den heutigen Bestand", () => {
    const r = outOfStock([], 0, [], d("2026-11-04"), now, 365);
    expect(r.daysOut).toBeCloseTo(10, 0);
    expect(r.outShare).toBe(1);
    const s = outOfStock([], 5, [], d("2026-11-04"), now, 365);
    expect(s.daysOut).toBe(0);
  });
});

describe("daysToFirstSale", () => {
  it("zaehlt ab der Erfassung, Altverkaeufe zaehlen nicht", () => {
    const r = daysToFirstSale(d("2026-10-01"), [{ soldAt: d("2026-09-01"), qty: 1, unitPrice: 1 }, { soldAt: d("2026-10-11"), qty: 1, unitPrice: 1 }], d("2026-11-14"));
    expect(r).toEqual({ days: 10, waiting: false });
  });
  it("zaehlt ohne Verkauf die Wartezeit", () => {
    expect(daysToFirstSale(d("2026-11-04"), [], d("2026-11-14"))).toEqual({ days: 10, waiting: true });
  });
});

describe("capitalByGroup", () => {
  it("summiert Kapital, Ladenhueter-Anteil und Umschlag je Gruppe", () => {
    const g = capitalByGroup([
      { active: true, stock: 2, ek: 5, units365: 4, lifecycle: null, group: "Ordner 1" },
      { active: true, stock: 4, ek: 2.5, units365: 0, lifecycle: "auslisten", group: "Ordner 1" },
      { active: true, stock: 1, ek: 0, ekMissing: true, units365: 1, group: "Ordner 1" },
      { active: true, stock: 0, ek: 9, units365: 9, group: "Ordner 1" },
      { active: false, stock: 3, ek: 3, units365: 0, group: "Ordner 2" },
    ]);
    expect(g).toHaveLength(1);
    expect(g[0].capital).toBe(20);
    expect(g[0].stuckCapital).toBe(10);
    expect(g[0].stuckShare).toBe(0.5);
    expect(g[0].withoutEk).toBe(1);
    expect(g[0].turnsPerYear).toBeCloseTo(1); // 4 x 5 EUR Wareneinsatz / 20 EUR Kapital
    expect(g[0].daysOfCover).toBeCloseTo(365);
  });
});

import { monthlyBars, salesPattern } from "./kennzahlen";

describe("monthlyBars", () => {
  it("summiert Stueck je Monat, aeltester Monat zuerst, ignoriert Aelteres", () => {
    const now = new Date("2026-11-14T12:00:00Z");
    const bars = monthlyBars(
      [
        { soldAt: d("2026-11-02"), qty: 2, unitPrice: 1 },
        { soldAt: d("2026-11-10"), qty: 1, unitPrice: 1 },
        { soldAt: d("2026-09-15"), qty: 4, unitPrice: 1 },
        { soldAt: d("2025-11-20"), qty: 5, unitPrice: 1 }, // genau 12 Monate zurueck: erster Balken
        { soldAt: d("2025-10-20"), qty: 9, unitPrice: 1 }, // zu alt
      ],
      now
    );
    expect(bars).toHaveLength(12);
    expect(bars[11]).toEqual({ label: "11.26", qty: 3 });
    expect(bars[9].qty).toBe(4);
    expect(bars[0]).toEqual({ label: "12.25", qty: 0 });
    expect(bars.reduce((n, b) => n + b.qty, 0)).toBe(7);
  });
});

describe("salesPattern", () => {
  it("rechnet Rhythmus, laengste Pause und Mengen je Verkauf", () => {
    const p = salesPattern([
      { soldAt: d("2026-01-01"), qty: 1, unitPrice: 1 },
      { soldAt: d("2026-01-11"), qty: 3, unitPrice: 1 },
      { soldAt: d("2026-02-10"), qty: 1, unitPrice: 1 },
    ]);
    expect(p.avgGapDays).toBeCloseTo(20);
    expect(p.longestGapDays).toBe(30);
    expect(p.singles).toBe(2);
    expect(p.multi).toBe(1);
  });
  it("liefert ohne zwei Verkaufstage keine Abstaende", () => {
    expect(salesPattern([{ soldAt: d("2026-01-01"), qty: 1, unitPrice: 1 }]).avgGapDays).toBeNull();
    expect(salesPattern([]).count).toBe(0);
  });
});
