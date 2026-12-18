import { describe, expect, it } from "vitest";
import { wochenVergleich } from "./overview";
import type { OrderView } from "./view";

const o = (day: string, revenue: number, adFee: number) => ({ placedAt: `${day}T10:00:00Z`, rating: { revenue, adFee } }) as unknown as OrderView;

describe("wochenVergleich", () => {
  it("trennt die letzten 7 Tage von der Vorwoche und rechnet den ROAS", () => {
    const orders = [o("2026-12-18", 40, 4), o("2026-12-12", 10, 1), o("2026-12-11", 30, 5), o("2026-12-04", 99, 9), o("2026-12-03", 99, 9)];
    const { woche, vorwoche } = wochenVergleich(orders, "2026-12-18");
    expect(woche).toMatchObject({ orders: 2, revenue: 50, adFees: 5, roas: 10 });
    expect(vorwoche).toMatchObject({ orders: 1, revenue: 30, adFees: 5, roas: 6 });
  });
  it("ROAS ohne Anzeigenkosten ist null", () => {
    expect(wochenVergleich([o("2026-12-18", 40, 0)], "2026-12-18").woche.roas).toBeNull();
  });
});
