import { describe, expect, it } from "vitest";
import { sumOrders } from "./days";
import type { OrderView } from "./view";

function ov(id: string, placedAt: string, rating: Record<string, unknown>): OrderView {
  return { id, placedAt, rating: { shippingIncome: 0, ekEstimated: false, ...rating } } as unknown as OrderView;
}

describe("Ab 2027: Rohertrag und Quoten auf Basis nach Umsatzsteuer (R6, R7)", () => {
  const jan = ov("j", "2027-01-10T10:00:00Z", { revenue: 20, ust: 3.19, ek: 7.36, profit: 4 });

  it("Rohertrag wie im Detail: 20 - 3,19 - 7,36 = 9,45 EUR", () => {
    expect(sumOrders([jan]).gross).toBeCloseTo(9.45, 2);
  });

  it("Quote teilt durch den Umsatz nach USt der Bestellungen mit Gewinn", () => {
    const offen = ov("o", "2027-01-10T11:00:00Z", { revenue: 10, ust: 1.6, ek: 0, profit: null });
    const s = sumOrders([jan, offen]);
    expect(s.revenue).toBe(30);
    expect(s.profitRevenue).toBeCloseTo(16.81, 2);
    expect(s.margin).toBeCloseTo(4 / 16.81, 4);
  });

  it("bis 2026 ohne USt wie bisher", () => {
    const dez = ov("d", "2026-12-10T10:00:00Z", { revenue: 20, shippingIncome: 1, ust: 0, ek: 8, profit: 5 });
    const s = sumOrders([dez]);
    expect(s.gross).toBe(13);
    expect(s.margin).toBeCloseTo(5 / 21, 4);
  });
});
