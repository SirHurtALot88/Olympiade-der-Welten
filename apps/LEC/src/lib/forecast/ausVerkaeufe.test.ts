import { describe, expect, it } from "vitest";
import type { VerkaufTabelle, VerkaufZeile } from "../verkaeufe/tabelle";
import { ergaenzeEuer, euerAusTabelle, vergleicheMitEuer } from "./ausVerkaeufe";

// Nur erfundene Zahlen.
const z = (monat: string, b: string | null): VerkaufZeile => ({ monat, b, c: "200", m: null, o: null, p: "10", q: "=100+50", r: "20", s: "30", t: "5", tage: null, marge: true });
const t: VerkaufTabelle = { notizen: [], zeilen: [z("2026-11", "1000"), z("2026-12", "1500"), z("2027-01", "900"), z("2026-10", null)], bereiche: { bc: { von: "2026-10", bis: "2027-01" }, pqrsu: { von: "2026-10", bis: "2027-01" }, jk: { von: "2026-10", bis: "2027-01" } }, summeE: null };

describe("Forecast aus eBay Verkäufe", () => {
  it("ordnet zu und nimmt weder den laufenden noch leere Monate", () => {
    const a = euerAusTabelle(t, "2027-01-15");
    expect(a.map((x) => [x.jahr, x.monat])).toEqual([[2026, 10], [2026, 11]]);
    expect(a[0]).toMatchObject({ umsatz: 1000, wareneinkauf: 160, gebuehren: 200, betriebskosten: 55, status: "vorlaeufig" });
  });
  it("echte EÜR hat Vorrang", () => {
    const a = euerAusTabelle(t, "2027-01-15");
    const echt = [{ jahr: 2026, monat: 10, umsatz: 1, wareneinkauf: 1, gebuehren: 1, betriebskosten: 1, status: "ist" }];
    const e = ergaenzeEuer(echt, a);
    expect(e).toHaveLength(2);
    expect(e[0].umsatz).toBe(1);
    expect(e[1]).toMatchObject({ jahr: 2026, monat: 11, status: "vorlaeufig" });
    expect(vergleicheMitEuer(echt, a)).toHaveLength(1);
  });
});
