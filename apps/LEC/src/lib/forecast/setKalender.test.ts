import { describe, expect, it } from "vitest";
import { displayEinkaufJahr, einzelQuoteOhneDisplays, kalenderJeMonat, SET_KALENDER_2027, VERKAUFSKURVE, zahlMonat, zusatzWirkung } from "./setKalender";

const summe = (a: number[]) => a.reduce((x, y) => x + y, 0);

describe("Set-Kalender", () => {
  it("zählt gekaufte Sets nicht zum Einkauf, markiert sie aber", () => {
    const jan = kalenderJeMonat(SET_KALENDER_2027)["2027-01"];
    expect(jan.einkauf).toBe(4 * 55);
    expect(jan.sets.map((s) => s.imIst)).toEqual([true, false]);
    expect(displayEinkaufJahr(SET_KALENDER_2027, 2027)).toBe(7 * 4 * 55 + 4 * 175 + 4 * 35);
  });

  it("Override und Displays je Set wirken, gekaufte und mögliche bleiben", () => {
    expect(kalenderJeMonat(SET_KALENDER_2027, { displaysOverride: { imph: 2 } })["2027-01"].einkauf).toBe(2 * 55);
    const k = kalenderJeMonat(SET_KALENDER_2027, { displaysJeSet: 2, displaysOverride: { mzmc: 6 } });
    expect(k["2027-01"].einkauf).toBe(2 * 55);
    expect(k["2027-01"].sets[0].displays).toBe(4);
    expect(k["2027-03"].einkauf).toBe(6 * 55);
    expect(k["2027-04"].einkauf).toBe(2 * 55);
  });

  it("Magic und Pokémon stehen mit 0 im Kalender", () => {
    const feb = kalenderJeMonat(SET_KALENDER_2027, { displaysJeSet: 4 })["2027-02"];
    expect(feb.sets.map((s) => s.art)).toEqual(["magic", "pokemon"]);
    expect(feb.einkauf).toBe(0);
  });

  it("Verkaufskurve: nichts im Kaufmonat, 20 % bis Monat 3, 55 % bis Monat 6, alles bis Monat 12", () => {
    expect(VERKAUFSKURVE[0]).toBe(0);
    expect(summe(VERKAUFSKURVE.slice(0, 4))).toBeCloseTo(0.2, 9);
    expect(summe(VERKAUFSKURVE.slice(0, 7))).toBeCloseTo(0.55, 9);
    expect(summe(VERKAUFSKURVE)).toBeCloseTo(1, 9);
    expect(VERKAUFSKURVE).toHaveLength(13);
  });
});

describe("Zusatz-Einkauf", () => {
  const eingabe = { start: "2027-01", monate: 13, einkaufJeMonat: { "2027-01": 200 }, faktor: 2, qZ: 30, qPV: 10, vstAnteil: 1, diff: true };
  const r = zusatzWirkung(eingabe);

  it("Umsatz folgt der Kurve, das Geld ist im Startmonat negativ", () => {
    expect(r[0].dUmsatz).toBe(0);
    expect(r[1].dUmsatz).toBeCloseTo((200 * 2 * 0.2) / 3, 6);
    expect(r[0].dGeld).toBeLessThan(0);
  });

  it("kumuliert nach 12 Monaten nach dem Kauf ist die Summe", () => {
    expect(summe(r.map((x) => x.dUmsatz))).toBeCloseTo(400, 6);
    expect(r[12].dGeld).toBeCloseTo(summe(r.map((x) => x.dGewinn)), 6);
    // Voller Vorsteuerabzug: 19/119 × (Umsatz − Einkauf − 85 % Gebühren − 40 % Porto).
    const ust = (19 / 119) * (400 - 200 - 0.85 * 120 - 0.4 * 40);
    expect(summe(r.map((x) => x.dUst))).toBeCloseTo(ust, 6);
    expect(r[12].dGeld).toBeCloseTo(400 - 200 - 120 - 40 - ust, 6);
  });

  it("ohne Umsatzsteuer und vor 2027 ist dUst 0", () => {
    expect(zusatzWirkung({ ...eingabe, ust2027: false }).every((x) => x.dUst === 0)).toBe(true);
    const alt = zusatzWirkung({ ...eingabe, start: "2026-12", monate: 2, einkaufJeMonat: { "2026-12": 200 } });
    expect(alt.map((x) => x.monat)).toEqual(["2026-12", "2027-01"]);
    expect(alt[0].dUst).toBe(0);
    expect(alt[1].dUst).toBeGreaterThan(0);
  });

  it("Einzelkartenquote ohne Displays, nie negativ", () => {
    expect(einzelQuoteOhneDisplays(40, 20000, 2000)).toBeCloseTo(30, 6);
    expect(einzelQuoteOhneDisplays(5, 20000, 2000)).toBe(0);
    expect(einzelQuoteOhneDisplays(40, 0, 2000)).toBe(40);
  });
});

describe("zahlMonat", () => {
  it("eine Woche vor Erscheinen, am Monatsanfang im Vormonat", () => {
    expect(zahlMonat("2027-03-18")).toBe("2027-03");
    expect(zahlMonat("2027-06-05")).toBe("2027-05");
    expect(zahlMonat("2027-01-03")).toBe("2026-12");
  });
});
