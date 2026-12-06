import { describe, expect, it } from "vitest";
import { computeQuarter, dueDay, openFilings, projectQuarter, projectQuarterMuster, sollRuecklage } from "./quarter";
import { taxReminders } from "./reminders";
import { STANDARD_UST_REGEL, ustLiquiditaet, zahlplanAb, zahlungsMonat, type UstRegel } from "./zahlung";

/** Zahllast je Monat 2027: Q1 380, Q2 480, Q3 584 (zusammen 1.444 €), Q4 546 € (Planung Chris 05.12.2026). */
const ZL27 = [100, 130, 150, 150, 160, 170, 180, 200, 204, 180, 186, 180];
const zl = { 2026: Array(12).fill(0), 2027: ZL27, 2028: ZL27.map((v) => v * 2) };
const sum = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) * 100) / 100;

describe("Zahlungsmonate", () => {
  it("vierteljährlich: Monat nach dem Quartalsende, Q4 im Januar des Folgejahres", () => {
    expect(zahlungsMonat(2027, 0, STANDARD_UST_REGEL)).toEqual({ y: 2027, m: 3 });
    expect(zahlungsMonat(2027, 2, STANDARD_UST_REGEL)).toEqual({ y: 2027, m: 3 });
    expect(zahlungsMonat(2027, 4, STANDARD_UST_REGEL)).toEqual({ y: 2027, m: 6 });
    expect(zahlungsMonat(2027, 8, STANDARD_UST_REGEL)).toEqual({ y: 2027, m: 9 });
    expect(zahlungsMonat(2027, 11, STANDARD_UST_REGEL)).toEqual({ y: 2028, m: 0 });
  });
  it("mit Dauerfristverlängerung je einen Monat später", () => {
    const r: UstRegel = { modus: "quartal", dfv: true };
    expect(zahlungsMonat(2027, 1, r)).toEqual({ y: 2027, m: 4 });
    expect(zahlungsMonat(2027, 11, r)).toEqual({ y: 2028, m: 1 });
  });
  it("monatlich: Folgemonat, mit Dauerfristverlängerung im übernächsten", () => {
    expect(zahlungsMonat(2027, 0, { modus: "monat", dfv: false })).toEqual({ y: 2027, m: 1 });
    expect(zahlungsMonat(2027, 11, { modus: "monat", dfv: false })).toEqual({ y: 2028, m: 0 });
    expect(zahlungsMonat(2027, 11, { modus: "monat", dfv: true })).toEqual({ y: 2028, m: 1 });
  });
});

describe("ustLiquiditaet", () => {
  it("Quartal ohne Dauerfrist: 1.444 € Abfluss 2027, Q4 im Januar 2028", () => {
    const l = ustLiquiditaet(zl, STANDARD_UST_REGEL);
    expect(l.zahlung[2027][3]).toBe(380);
    expect(l.zahlung[2027][6]).toBe(480);
    expect(l.zahlung[2027][9]).toBe(584);
    expect(sum(l.zahlung[2027])).toBe(1444);
    expect(l.zahlung[2028][0]).toBe(546);
    expect(l.offen[2027][11]).toBe(546); // Q4 entstanden, noch nicht gezahlt
    expect(l.offen[2028][0]).toBe(2 * ZL27[0]); // Januar 2028: Q4 2027 gezahlt, Januar 2028 entstanden
    expect(l.ueberhang).toBe(2 * 546); // Q4 2028 im Januar 2029
  });
  it("Quartal mit Dauerfrist: Mai, August, November, Q4 im Februar", () => {
    const l = ustLiquiditaet(zl, { modus: "quartal", dfv: true });
    expect([l.zahlung[2027][4], l.zahlung[2027][7], l.zahlung[2027][10]]).toEqual([380, 480, 584]);
    expect(sum(l.zahlung[2027])).toBe(1444);
    expect(l.zahlung[2028][1]).toBe(546);
  });
  it("monatlich ohne Dauerfrist: Zahllast im Folgemonat, Dezember im Januar", () => {
    const l = ustLiquiditaet(zl, { modus: "monat", dfv: false });
    expect(l.zahlung[2027][0]).toBe(0);
    expect(l.zahlung[2027][1]).toBe(100);
    expect(sum(l.zahlung[2027])).toBe(1444 + 546 - 180);
    expect(l.zahlung[2028][0]).toBe(180);
  });
  it("monatlich mit Dauerfrist: Sondervorauszahlung 1/11 im Februar, mit dem Dezember verrechnet", () => {
    const l = ustLiquiditaet(zl, { modus: "monat", dfv: true });
    const svz = 1990 / 11;
    expect(l.zahlung[2027][1]).toBeCloseTo(svz, 2);
    expect(l.zahlung[2027][2]).toBe(100);
    expect(l.zahlung[2028][1]).toBeCloseTo(180 - svz + 3980 / 11, 2); // Dezember 2027 abzüglich Sondervorauszahlung 2027, dazu die für 2028
  });
  it("Summe der Zahlungen = Summe der Zahllasten, nichts geht verloren", () => {
    for (const r of [STANDARD_UST_REGEL, { modus: "quartal", dfv: true }, { modus: "monat", dfv: false }, { modus: "monat", dfv: true }] as UstRegel[]) {
      const l = ustLiquiditaet(zl, r);
      const gezahlt = sum([...l.zahlung[2026], ...l.zahlung[2027], ...l.zahlung[2028]]) + l.ueberhang;
      expect(Math.abs(gezahlt - sum([...zl[2027], ...zl[2028]]))).toBeLessThan(0.05);
    }
  });
});

describe("Zahlplan", () => {
  it("nächste Quartals-Termine mit Werktagsregel, ohne und mit Dauerfrist", () => {
    const l = ustLiquiditaet(zl, STANDARD_UST_REGEL);
    const p = zahlplanAb("2027-04-13", l, STANDARD_UST_REGEL, 4);
    expect(p.map((e) => [e.key, e.due, e.betrag])).toEqual([
      ["2027-Q2", "2027-07-12", 480],
      ["2027-Q3", "2027-10-11", 584],
      ["2027-Q4", "2028-01-10", 546],
      ["2028-Q1", "2028-04-10", 2 * 380],
    ]);
    const r: UstRegel = { modus: "quartal", dfv: true };
    const pd = zahlplanAb("2027-01-01", ustLiquiditaet(zl, r), r, 2);
    expect(pd.map((e) => [e.key, e.due])).toEqual([["2027-Q1", "2027-05-10"], ["2027-Q2", "2027-08-10"]]);
  });
  it("vor 2027 kein Eintrag für ein Quartal 2026", () => {
    const l = ustLiquiditaet(zl, STANDARD_UST_REGEL);
    expect(zahlplanAb("2026-12-05", l, STANDARD_UST_REGEL, 1)[0].key).toBe("2027-Q1");
  });
});

describe("Fristen mit Dauerfristverlängerung", () => {
  it("dueDay und openFilings rechnen einen Monat später", () => {
    expect(dueDay({ year: 2027, q: 1 }, true)).toBe("2027-05-10");
    expect(dueDay({ year: 2027, q: 4 }, true)).toBe("2028-02-10");
    expect(dueDay({ year: 2020, q: 1 })).toBe("2020-04-14"); // 10.04.2020 war Karfreitag, 13.04. Ostermontag
    expect(openFilings("2027-04-13", {}, true)[0].overdue).toBe(false);
    expect(openFilings("2027-05-11", {}, true)[0].overdue).toBe(true);
  });
});

describe("Rücklage", () => {
  it("Soll = 8 % vom Bruttoumsatz", () => {
    expect(sollRuecklage(1000)).toBe(80);
    expect(sollRuecklage(1234.56)).toBe(98.76);
    expect(sollRuecklage(-5)).toBe(0);
  });
  it("Hochrechnung nach Monatsmuster: starker Januar, schwacher Rest", () => {
    const id = { year: 2027, q: 1 };
    const t = computeQuarter(id, [{ day: "2027-01-31", revenue: 1190, shipping: 0, ebayFees: 0, country: "DE" }], []);
    // Muster: Januar 600, Februar 200, März 200; Ende Januar ist der Januar komplett, 60 % des Quartals.
    const m = projectQuarterMuster(t, "2027-01-31", [600, 200, 200])!;
    expect(m.factor).toBeCloseTo(1 / 0.6, 6);
    expect(m.zahllast).toBeCloseTo(t.zahllast / 0.6, 1);
    // linear wäre nach 31 von 90 Tagen deutlich höher
    expect(projectQuarter(t, "2027-01-31")!.zahllast).toBeGreaterThan(m.zahllast);
    expect(projectQuarterMuster(t, "2027-03-31", [600, 200, 200])).toBeNull();
    expect(projectQuarterMuster(t, "2027-01-31", [0, 0, 0])).toBeNull();
  });
});

describe("Meldetexte", () => {
  const l = ustLiquiditaet(zl, STANDARD_UST_REGEL);
  const plan = zahlplanAb("2027-01-01", l, STANDARD_UST_REGEL, 8);
  it("am 1. des Monats: Rücklage für den Vormonat", () => {
    const r = taxReminders("2027-05-01", { monthZahllast: { "2027-04": { zahllast: 1000, gross: 12_500 } }, plan });
    expect(r).toEqual([{ kind: "ruecklage", month: "2027-04", betrag: 1000, text: "Rücklage für April 2027: 1.000 € (echte Zahllast des Monats; Gegenprobe 8 % vom Umsatz: 1.000 €)" }]);
    expect(taxReminders("2027-05-02", { monthZahllast: { "2027-04": { zahllast: 1000, gross: 12_500 } }, plan })).toEqual([]);
  });
  it("kein Rücklage-Hinweis für Monate vor der Regelbesteuerung", () => {
    expect(taxReminders("2027-01-01", { monthZahllast: { "2026-12": { zahllast: 400, gross: 5000 } }, plan })).toEqual([]);
  });
  it("14 und 3 Tage vor der Frist, Frist nach Werktagsregel (12.04.2027 statt Samstag 10.04.)", () => {
    expect(taxReminders("2027-03-29", { plan }).map((r) => r.text)).toEqual(["Voranmeldung 1. Quartal 2027 fällig am 12.04.2027, Zahllast etwa 380 €"]);
    expect(taxReminders("2027-04-09", { plan })[0]).toMatchObject({ kind: "frist", tage: 3, key: "2027-Q1" });
    expect(taxReminders("2027-04-08", { plan })).toEqual([]);
    expect(taxReminders("2027-10-08", { plan })[0]).toMatchObject({ tage: 3, key: "2027-Q3" }); // Frist 11.10. (Sonntag 10.)
  });
  it("Jahreswechsel: Q4 2027 fällig 10.01.2028", () => {
    expect(taxReminders("2027-12-27", { plan })[0].text).toBe("Voranmeldung 4. Quartal 2027 fällig am 10.01.2028, Zahllast etwa 546 €");
  });
  it("abgegebene Voranmeldung wird nicht mehr gemeldet", () => {
    expect(taxReminders("2027-03-29", { plan, filed: { "2027-Q1": "2027-03-20" } })).toEqual([]);
  });
});
