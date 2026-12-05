import { describe, expect, it } from "vitest";
import { pickPeriods, type OfferPeriod } from "./periods";
import { buildRoasHistory, overlappingFacts, type AdReportSummary } from "./roas";
import { ratesCsv } from "./rates";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
const rep = (id: string, from: string, to: string, o: Partial<AdReportSummary> = {}): AdReportSummary => ({
  id, periodStart: d(from), periodEnd: d(to), adImpressions: 1000, adClicks: 20, adSold: 10, organicSold: 30, adRevenue: 100, adFees: 10, organicImpressions: 5000, measuredAdRate: 0.09, ...o,
});

describe("ROAS-Verlauf", () => {
  it("rechnet ROAS, Anteil und Tempo je Bericht, neuester zuerst", () => {
    const rows = buildRoasHistory([rep("a", "2026-09-04", "2026-12-02"), rep("b", "2027-02-01", "2027-02-14", { adSold: 14, organicSold: 14, adFees: 0 })], []);
    expect(rows.map((r) => r.id)).toEqual(["b", "a"]);
    expect(rows[0]).toMatchObject({ days: 14, roas: null, adShare: 0.5, adTempo: 1 });
    expect(rows[1]).toMatchObject({ days: 90, roas: 10, adShare: 0.25 });
    expect(rows[1].adTempo).toBeCloseTo(10 / 90, 6);
  });
  it("hängt Premium- und externe Kosten des überlappenden Verkaufsberichts an", () => {
    const facts = [
      { reportFrom: d("2026-01-01"), reportTo: d("2026-08-31"), adFeesPremium: 1, adFeesExternal: 2 },
      { reportFrom: d("2026-09-01"), reportTo: d("2026-12-02"), adFeesPremium: 30, adFeesExternal: 40 },
    ];
    expect(overlappingFacts(d("2026-09-04"), d("2026-12-02"), facts)).toMatchObject({ premium: 30, external: 40 });
    expect(overlappingFacts(d("2027-02-01"), d("2027-02-14"), facts)).toBeNull();
  });
});

describe("Berichte für einen Satz wählen", () => {
  const p = (from: string, to: string, adSold = 0): OfferPeriod => ({ periodStart: d(from), periodEnd: d(to), adImpressions: 100, adSold, organicSold: 0 });
  it("current beginnt nach der Änderung, before endete davor", () => {
    const periods = [p("2026-09-04", "2026-12-02", 5), p("2027-02-20", "2027-03-05", 1), p("2027-01-10", "2027-02-10", 2)];
    const r = pickPeriods(periods, "2027-02-15");
    expect(r.current).toMatchObject({ days: 14, adSold: 1, periodStart: "2027-02-20" });
    expect(r.before).toMatchObject({ days: 32, adSold: 2 });
  });
  it("ein Bericht, der vor der Änderung beginnt, zählt nicht für den neuen Satz", () => {
    expect(pickPeriods([p("2027-02-01", "2027-03-01")], "2027-02-15").current).toBeNull();
  });
  it("ohne Satzdatum zählt der neueste Bericht", () => {
    expect(pickPeriods([p("2026-09-04", "2026-12-02", 5), p("2027-02-01", "2027-02-14", 1)], null).current).toMatchObject({ adSold: 1 });
  });
});

describe("Export", () => {
  it("CSV mit Komma und einer Nachkommastelle", () => {
    expect(ratesCsv([{ itemId: "123", rate: 9 }, { itemId: "456", rate: 4.15 }])).toBe("Artikelnummer;Anzeigensatz\r\n123;9,0\r\n456;4,2\r\n");
  });
});
