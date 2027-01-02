import { describe, expect, it } from "vitest";
import { gesamtSumme, jahresSumme, monatsWerte, zwoelfMonate } from "./auswertung";
import { neueZeile, type VerkaufTabelle } from "./tabelle";

const tabelle: VerkaufTabelle = {
  notizen: [],
  summeE: null,
  bereiche: { bc: { von: "2025-01", bis: "2027-01" }, pqrsu: { von: "2025-01", bis: "2027-01" }, jk: { von: "2025-01", bis: "2027-01" } },
  zeilen: Array.from({ length: 25 }, (_, i) => {
    const jahr = 2025 + Math.floor(i / 12);
    return { ...neueZeile(`${jahr}-${String((i % 12) + 1).padStart(2, "0")}`, null), b: jahr === 2025 ? "100" : "200", c: "20", q: "10" };
  }),
};

describe("Auswertung eBay Verkäufe", () => {
  it("zählt nur abgeschlossene Monate und vergleicht 12 gegen 12", () => {
    const w = monatsWerte(tabelle, "2027-01-02");
    expect(w).toHaveLength(24);
    expect(zwoelfMonate(w, (x) => x.umsatz)).toEqual({ aktuell: 2400, vorher: 1200 });
    expect(zwoelfMonate(w.slice(0, 13), (x) => x.umsatz).vorher).toBeNull();
  });
  it("summiert je Jahr", () => {
    const s = jahresSumme(tabelle, "2026", "2027-01-02");
    expect(s.umsatz).toBe(2400);
    expect(s.netto).toBe(2160);
    expect(s.gewinn).toBe(2040);
  });
  it("Gesamt ist die Summe der Jahreszeilen, unabhängig von den festen Excel-Bereichen", () => {
    const g = gesamtSumme(tabelle, "2027-02-01");
    const summe = ["2025", "2026", "2027"].reduce((a, j) => a + jahresSumme(tabelle, j, "2027-02-01").netto, 0);
    expect(g.netto).toBeCloseTo(summe, 6);
    expect(g.umsatz).toBe(12 * 100 + 12 * 200 + 200);
  });
});
