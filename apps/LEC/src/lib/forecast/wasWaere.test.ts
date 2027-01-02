import { describe, expect, it } from "vitest";
import { hochrechnung, horizont, liesAnnahme, monatPlus, STANDARD_ANNAHME, wirkung } from "./wasWaere";

const settings = { qZ27: 30, qPV: 10, diff: 1 };
const monate = Array.from({ length: 12 }, (_, i) => ({ monat: `2026-${String(i + 1).padStart(2, "0")}`, u: 1000 }));

describe("rollierender Plan", () => {
  it("nimmt die Monatsende-Schätzung als Ist und plant sechs Monate", () => {
    const r = hochrechnung({ heuteMonat: "2027-01", tag: 31, tageImMonat: 31, istBisHeute: 2000, monate });
    expect(r.ende.mitte).toBe(2000);
    expect(r.rest).toBe(0);
    expect(r.folge.map((f) => f.monat)).toEqual(["2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07"]);
    // Februar: die letzten 3, 6 und 12 Monate enthalten einmal 2000.
    expect(r.folge[0].plan).toBeCloseTo(1000 + 1000 * (0.5 / 3 + 0.3 / 6 + 0.2 / 12), 6);
    expect(r.folge[0].tief).toBeCloseTo(r.folge[0].plan * 0.7, 6);
    expect(r.folge[5].hoch).toBeCloseTo(r.folge[5].plan * 1.7, 6);
  });
});

describe("Was wäre, wenn", () => {
  it("der Standard hat keine Wirkung", () => {
    expect(wirkung(STANDARD_ANNAHME, settings, "2027-01").every((x) => x.umsatz === 0 && x.gewinn === 0)).toBe(true);
  });

  it("Einzelkarten: ab Monat und Dauer", () => {
    const w = wirkung({ ...STANDARD_ANNAHME, einzel: 100, ab: "2027-02", dauer: 2 }, settings, "2027-01");
    expect(w[0].umsatz).toBe(0);
    expect(w[1].umsatz).toBeCloseTo(100 * 2.8 * 0.45, 6);
    expect(horizont(w, 12).umsatz).toBeGreaterThan(0);
    expect(horizont(w, 2).tief).toBeLessThanOrEqual(0);
    expect(horizont(w, 12).gewinn).toBeCloseTo(w[11].geld, 6);
  });

  it("Displays zählen nur als Abweichung, mit dem Faktor der Set-Art", () => {
    // IMPH (core, 55 €) im laufenden Monat: ein Display mehr.
    const mehr = wirkung({ ...STANDARD_ANNAHME, displays: { imph: 5 } }, settings, "2027-01");
    expect(mehr[0].umsatz).toBeCloseTo(55 * 1.1 * 0.45, 6);
    const weniger = wirkung({ ...STANDARD_ANNAHME, jeSet: 2 }, settings, "2027-01");
    expect(weniger[0].umsatz).toBeCloseTo(-2 * 55 * 1.1 * 0.45, 6);
    // Höherer Preis bei gleicher Stückzahl ist auch mehr Einkauf.
    expect(wirkung({ ...STANDARD_ANNAHME, preise: { imph: 65 } }, settings, "2027-01")[0].umsatz).toBeCloseTo(40 * 1.1 * 0.45, 6);
    // Gekaufte Sets und vergangene Monate ändern nichts.
    expect(wirkung({ ...STANDARD_ANNAHME, displays: { glvi: 8, imph: 8 } }, settings, "2027-02").every((x) => x.umsatz === 0)).toBe(true);
  });

  it("ein kaputter gespeicherter Stand wird ignoriert", () => {
    expect(liesAnnahme("{kaputt")).toEqual(STANDARD_ANNAHME);
    expect(liesAnnahme(null)).toEqual(STANDARD_ANNAHME);
    expect(liesAnnahme("5")).toEqual(STANDARD_ANNAHME);
    expect(liesAnnahme(JSON.stringify({ einzel: 99999, dauer: "x", ab: "morgen", displays: { imph: 2, x: -1 } }))).toMatchObject({ einzel: 1000, dauer: 1, ab: null, displays: { imph: 2 } });
    expect(monatPlus("2027-11", 3)).toBe("2028-02");
  });
});
