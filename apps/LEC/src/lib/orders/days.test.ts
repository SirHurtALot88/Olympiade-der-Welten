import { describe, expect, it } from "vitest";
import { dayKey, dayLabel, groupByDay, periodSums, startOfBerlinDay, weekStartKey } from "./days";
import type { OrderView } from "./view";

const o = (id: string, placedAt: string, revenue: number, profit: number | null, ekEstimated = false, ek = revenue * 0.4) =>
  ({ id, placedAt, rating: { revenue, profit, ekEstimated, ek } }) as unknown as OrderView;

describe("groupByDay", () => {
  const orders = [
    o("a", "2026-11-30T17:16:00Z", 7.64, 3.27),
    o("b", "2026-11-30T16:05:00Z", 7.64, 2.77),
    o("c", "2026-11-30T12:00:00Z", 28, 15.99, true),
    o("d", "2026-11-29T22:30:00Z", 10, null),
    o("e", "2026-11-29T09:00:00Z", 10, 4),
  ];
  it("fasst je Berliner Tag zusammen, neuester zuerst", () => {
    const g = groupByDay(orders);
    expect(g.map((x) => x.key)).toEqual(["2026-11-30", "2026-11-29"]);
    expect(g[0].count).toBe(3);
    expect(g[0].revenue).toBeCloseTo(43.28, 2);
    expect(g[0].profit).toBeCloseTo(22.03, 2);
    expect(g[0].margin).toBeCloseTo(22.03 / 43.28, 4);
    expect(g[0].estimated).toBe(true);
  });
  it("Bestellung ohne Gewinn zählt im Umsatz, nicht in Gewinn und Marge", () => {
    const g = groupByDay(orders)[1];
    expect(g.revenue).toBe(20);
    expect(g.profit).toBe(4);
    expect(g.margin).toBeCloseTo(0.4, 4);
    expect(g.open).toBe(1);
  });
  it("23:30 UTC gehört schon zum nächsten Berliner Tag", () => {
    expect(dayKey("2026-11-29T23:30:00Z")).toBe("2026-11-30");
  });
  it("kein Gewinn bekannt -> null", () => {
    const g = groupByDay([o("x", "2026-11-30T10:00:00Z", 5, null)])[0];
    expect(g.profit).toBeNull();
    expect(g.margin).toBeNull();
  });
});

describe("dayLabel", () => {
  const now = new Date("2026-11-30T20:00:00Z");
  it("Heute, Gestern, sonst Wochentag und Datum", () => {
    expect(dayLabel("2026-11-30", now)).toBe("Heute");
    expect(dayLabel("2026-11-29", now)).toBe("Gestern");
    expect(dayLabel("2026-11-27", now)).toMatch(/Fr.*27\.11\./);
  });
});

describe("Woche, Monat und Tagesbeginn", () => {
  it("Montag der Woche aus dem Tagesschluessel", () => {
    expect(weekStartKey("2026-12-02")).toBe("2026-11-30");
    expect(weekStartKey("2026-11-30")).toBe("2026-11-30");
    expect(weekStartKey("2026-12-06")).toBe("2026-11-30");
  });
  it("Summen fuer diese Woche und diesen Monat (Berliner Zeit)", () => {
    const now = new Date("2026-12-02T10:00:00Z");
    const list = [
      o("a", "2026-12-02T09:00:00Z", 10, 4),
      o("b", "2026-11-30T23:30:00Z", 10, 2),
      o("c", "2026-11-30T12:00:00Z", 20, null),
      o("d", "2026-11-20T12:00:00Z", 30, 9),
    ];
    const { week, month } = periodSums(list, now);
    expect(week.count).toBe(3);
    expect(week.revenue).toBe(40);
    expect(week.profit).toBe(6);
    expect(week.open).toBe(1);
    expect(month.count).toBe(2);
    expect(month.revenue).toBe(20);
    expect(month.margin).toBeCloseTo(0.3, 5);
    expect(week.days).toBe(3);
    // Rohertrag (DB I) nur über Bestellungen mit Gewinn/EK: a (10 − 4) + b (10 − 4)
    expect(week.gross).toBeCloseTo(12, 5);
    expect(month.days).toBe(2);
  });
  it("Beginn des Berliner Tages, im Winter und im Sommer", () => {
    expect(startOfBerlinDay("2026-12-02").toISOString()).toBe("2026-12-01T23:00:00.000Z");
    expect(startOfBerlinDay("2026-07-15").toISOString()).toBe("2026-07-14T22:00:00.000Z");
  });
});

describe("Umsatz inklusive Versand vom Käufer", () => {
  it("zählt den Versand, den der Käufer zahlt, zum Umsatz (wie eBay und EÜR)", async () => {
    const { sumOrders } = await import("./days");
    const withShip = { id: "s", placedAt: "2026-12-03T17:31:00Z", rating: { revenue: 25.49, shippingIncome: 6.49, profit: 10.85, ek: 8, ekEstimated: false } } as unknown as OrderView;
    const s = sumOrders([withShip]);
    expect(s.revenue).toBeCloseTo(31.98, 2);
    expect(s.gross).toBeCloseTo(23.98, 2);
    expect(s.margin).toBeCloseTo(10.85 / 31.98, 5);
  });
});
