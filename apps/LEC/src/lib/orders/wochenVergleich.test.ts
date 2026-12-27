import { describe, expect, it } from "vitest";
import { wochenVergleich } from "./overview";
import type { OrderView } from "./view";

const o = (day: string, revenue: number, adFee: number, extra: Record<string, unknown> = {}) =>
  ({ placedAt: `${day}T10:00:00Z`, rating: { revenue, adFee, profit: 1, ust: 0, shippingIncome: 0, ...extra } }) as unknown as OrderView;

describe("wochenVergleich", () => {
  it("trennt die letzten 7 Tage von der Vorwoche und rechnet den ROAS als Nebenzahl", () => {
    const orders = [o("2026-12-18", 40, 4), o("2026-12-12", 10, 1), o("2026-12-11", 30, 5), o("2026-12-04", 99, 9), o("2026-12-03", 99, 9)];
    const { woche, vorwoche } = wochenVergleich(orders, "2026-12-18");
    expect(woche).toMatchObject({ orders: 2, revenue: 50, adFees: 5, roas: 10 });
    expect(vorwoche).toMatchObject({ orders: 1, revenue: 30, adFees: 5, roas: 6 });
  });
  it("ROAS ohne Anzeigenkosten ist null", () => {
    expect(wochenVergleich([o("2026-12-18", 40, 0)], "2026-12-18").woche.roas).toBeNull();
  });
  it("Nettoumsatz summiert den Bestellgewinn, Umsatz (inkl. Käuferversand) ohne USt zieht die ganze Steuer ab", () => {
    // Regelbesteuerung: 23,80 € Artikel + 5,95 € Versand, USt 19/119 auf beides = 4,75 €; davon entfallen 3,80 € auf den Artikel.
    const regel = o("2027-01-05", 23.8, 2, { shippingIncome: 5.95, ust: 4.75, profit: 6.5 });
    const klein = o("2027-01-04", 10, 1, { profit: 3 });
    const offen = o("2027-01-03", 5, 0.5, { profit: null });
    const { woche } = wochenVergleich([regel, klein, offen], "2027-01-05");
    expect(woche.revenue).toBe(44.75);
    expect(woche.umsatzOhneUst).toBe(40);
    expect(woche.nettoUmsatz).toBe(9.5);
    expect(woche.ohneRechnung).toBe(1);
  });
});
