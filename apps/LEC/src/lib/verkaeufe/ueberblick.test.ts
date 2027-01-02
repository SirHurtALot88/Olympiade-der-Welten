import { describe, expect, it } from "vitest";
import { berechneZeile, type VerkaufTabelle, type VerkaufZeile } from "./tabelle";
import { monatsBlick, standardMonat, treppe, vormonatVon, vorjahrVon } from "./ueberblick";

// Nur erfundene Zahlen.
const z = (monat: string, b: string | null, c: string | null, q: string | null): VerkaufZeile => ({ monat, b, c, m: null, o: null, p: "0", q, r: null, s: "100", t: null, tage: null, marge: true });
const tab: VerkaufTabelle = {
  notizen: [],
  zeilen: [z("2026-01", "1000", "200", "100"), z("2026-12", "2000", "400", "500"), z("2027-01", "1190", "119", "200")],
  bereiche: { bc: { von: "2026-01", bis: "2027-01" }, pqrsu: { von: "2026-01", bis: "2027-01" }, jk: { von: "2026-01", bis: "2027-01" } },
  summeE: null,
};

describe("Monatsblick", () => {
  it("rechnet Monatsnamen und Vergleichsmonate", () => {
    expect(vormonatVon("2027-01")).toBe("2026-12");
    expect(vorjahrVon("2027-01")).toBe("2026-01");
  });
  it("nimmt standardmäßig den laufenden Monat mit Umsatz", () => {
    expect(standardMonat(tab, "2027-01-10")).toBe("2027-01");
    expect(standardMonat(tab, "2027-02-03")).toBe("2027-01");
  });
  it("rechnet hoch, vergleicht und bewertet den Einkauf gegen den Plan", () => {
    const b = monatsBlick(tab, "2027-01", "2027-01-10", {}, { revenue: 3000, purchase: 600 })!;
    expect(b.laufend).toBe(true);
    expect(b.vormonat).toBe(2000);
    expect(b.vorjahr).toBe(1000);
    expect(b.hochrechnung).toBeCloseTo((1190 / 9) * 31, 5);
    expect(b.einkaufFrei).toBe(400);
    expect(b.ampel).toBe("gut");
    expect(monatsBlick(tab, "2027-01", "2027-01-10", {}, { revenue: 3000, purchase: 150 })!.ampel).toBe("schlecht");
  });
  it("Monatsanfang ist ein Zwischenstand ohne Marge und Quote, Hochrechnung erst ab 3 Tagen", () => {
    const b = monatsBlick(tab, "2027-01", "2027-01-02", {}, null)!;
    expect(b.zwischenstand).toBe(true);
    expect(b.marge).toBeNull();
    expect(b.einkaufQuote).toBeNull();
    expect(b.hochrechnung).toBeNull();
    expect(b.urteil).toContain("Zwischenstand");
  });
  it("Treppe endet beim Gewinn der Tabelle, ab 2027 mit Umsatzsteuer und Kosten ohne Vorsteuer", () => {
    const s = treppe(tab.zeilen[2], tab.zeilen[1], "2027-02-01", {});
    const u = berechneZeile(tab.zeilen[2], tab.zeilen[1], "2027-02-01", {}).u;
    expect(s[s.length - 1].wert).toBeCloseTo(u, 6);
    expect(s.find((x) => x.key === "ust")?.wert).toBeCloseTo(190, 6);
    expect(s.find((x) => x.key === "c")?.wert).toBeCloseTo(100, 6);
    expect(treppe(tab.zeilen[1], tab.zeilen[0], "2027-02-01", {}).some((x) => x.key === "ust")).toBe(false);
  });
  it("Mat-Quote rechnet ab 2027 weiter vom Bruttoumsatz", () => {
    expect(berechneZeile(tab.zeilen[2], tab.zeilen[1], "2027-02-01", {}).x).toBeCloseTo(200 / 1190, 6);
  });
});
