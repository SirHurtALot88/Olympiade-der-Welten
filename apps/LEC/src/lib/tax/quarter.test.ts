import { describe, expect, it } from "vitest";
import { computeQuarter, dueDay, openFilings, parseQuarter, projectQuarter, quarterOfDay, quarterRange, regionOf } from "./quarter";

describe("Quartale", () => {
  it("Bereich, Zuordnung und Eingabe", () => {
    expect(quarterRange({ year: 2027, q: 1 })).toEqual({ from: "2027-01-01", to: "2027-03-31" });
    expect(quarterRange({ year: 2028, q: 1 }).to).toBe("2028-03-31");
    expect(quarterRange({ year: 2027, q: 4 })).toEqual({ from: "2027-10-01", to: "2027-12-31" });
    expect(quarterOfDay("2027-05-14")).toEqual({ year: 2027, q: 2 });
    expect(parseQuarter("2027-Q3")).toEqual({ year: 2027, q: 3 });
    expect(parseQuarter("murks")).toBeNull();
  });

  it("Fälligkeit: 10. nach Quartalsende, Wochenende und Feiertag verschieben", () => {
    expect(dueDay({ year: 2027, q: 1 })).toBe("2027-04-12"); // 10.04.2027 ist ein Samstag
    expect(dueDay({ year: 2027, q: 2 })).toBe("2027-07-12"); // 10.07.2027 ist ein Samstag
    expect(dueDay({ year: 2027, q: 3 })).toBe("2027-10-11"); // 10.10.2027 ist ein Sonntag
    expect(dueDay({ year: 2027, q: 4 })).toBe("2028-01-10"); // Montag
  });

  it("offene Voranmeldungen erst nach Quartalsende, abgegebene fallen raus", () => {
    expect(openFilings("2027-03-31", {})).toEqual([]);
    expect(openFilings("2027-04-01", {})).toEqual([{ id: { year: 2027, q: 1 }, due: "2027-04-12", overdue: false }]);
    expect(openFilings("2027-04-13", {})[0].overdue).toBe(true);
    expect(openFilings("2027-07-02", { "2027-Q1": "2027-04-08" })).toEqual([{ id: { year: 2027, q: 2 }, due: "2027-07-12", overdue: false }]);
    expect(openFilings("2026-12-05", {})).toEqual([]);
  });

  it("Länder", () => {
    expect(regionOf(null)).toBe("de");
    expect(regionOf("DE")).toBe("de");
    expect(regionOf("AT")).toBe("eu");
    expect(regionOf("CH")).toBe("drittland");
  });
});

describe("computeQuarter", () => {
  const id = { year: 2027, q: 1 };
  it("Umsatzsteuer aus Brutto inkl. Versand, Vorsteuer aus Belegen, eBay geschätzt nur ohne Monatsrechnung", () => {
    const t = computeQuarter(
      id,
      [
        { day: "2027-01-05", revenue: 100, shipping: 19, ebayFees: 11.9, country: "DE" },
        { day: "2027-02-05", revenue: 238, shipping: 0, ebayFees: 23.8, country: "CH" },
        { day: "2026-12-31", revenue: 999, shipping: 0, ebayFees: 0, country: "DE" },
      ],
      [
        { day: "2027-01-20", kind: "display", amount: 119, rate: 19 },
        { day: "2027-02-28", kind: "ebay", amount: 59.5, rate: 19 },
        { day: "2027-03-01", kind: "entnahme", amount: 10, rate: 19 },
      ],
    );
    expect(t.gross).toBe(357);
    expect(t.orders).toBe(2);
    // 357 / 1,19 = 300 netto + 10 Entnahme
    expect(t.kz81).toBe(310);
    expect(t.ust).toBeCloseTo(57 + 1.9, 2);
    // Display 19 + eBay-Rechnung Februar 9,50 + Schätzung Januar 1,90 (Februar hat eine Rechnung)
    expect(t.kz66).toBeCloseTo(30.4, 2);
    expect(t.zahllast).toBeCloseTo(58.9 - 30.4, 2);
    expect(t.drittland).toEqual({ orders: 1, gross: 238 });
    expect(t.months.map((m) => m.ebayEstimated)).toEqual([true, false, false]);
    expect(t.regel).toBe(true);
  });

  it("Probelauf vor 2027 und Hochrechnung im laufenden Quartal", () => {
    const t = computeQuarter({ year: 2026, q: 4 }, [{ day: "2026-10-10", revenue: 119, shipping: 0, ebayFees: 0, country: null }], []);
    expect(t.regel).toBe(false);
    expect(t.zahllast).toBe(19);
    const p = projectQuarter(t, "2026-11-15");
    expect(p!.factor).toBeCloseTo(92 / 46, 5);
    expect(projectQuarter(t, "2027-01-02")).toBeNull();
  });
});
