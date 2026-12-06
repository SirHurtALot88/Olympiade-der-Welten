import { describe, expect, it } from "vitest";
import { differenzQuartal, schattenZahllast, summiereJahr } from "./differenz";
import { computeQuarter } from "./quarter";
import { UST_IN_BRUTTO as IN_GROSS } from "./regime";

const base = { umsatz: 1190, wareneinkauf: 595, uebrigeVorsteuer: 0, entnahmeUst: 0, echteZahllast: 0 };

describe("Schattenrechnung Differenzbesteuerung", () => {
  it("q = 0: nur Gesamtdifferenz, keine Vorsteuer auf Ware", () => {
    const s = schattenZahllast({ ...base, q: 0 });
    expect(s.ustRegulaer).toBe(0);
    expect(s.vorsteuerWare).toBe(0);
    expect(s.ustDifferenz).toBeCloseTo((1190 - 595) * IN_GROSS, 2);
    expect(s.zahllast).toBeCloseTo(s.ustDifferenz, 2);
  });

  it("q = 0,5: halb regulär, halb Differenz", () => {
    const s = schattenZahllast({ ...base, q: 0.5 });
    expect(s.ustRegulaer).toBeCloseTo(595 * IN_GROSS, 2);
    expect(s.vorsteuerWare).toBeCloseTo(297.5 * IN_GROSS, 2);
    expect(s.ustDifferenz).toBeCloseTo((595 - 297.5) * IN_GROSS, 2);
  });

  it("q = 1: gleich der Regelbesteuerung", () => {
    const s = schattenZahllast({ ...base, q: 1 });
    expect(s.ustDifferenz).toBe(0);
    expect(s.zahllast).toBeCloseTo((1190 - 595) * IN_GROSS, 2);
  });

  it("negative Differenz verfällt (Einkauf über Umsatz)", () => {
    const s = schattenZahllast({ umsatz: 100, wareneinkauf: 500, q: 0, uebrigeVorsteuer: 0, entnahmeUst: 0, echteZahllast: 0 });
    expect(s.ustDifferenz).toBe(0);
    expect(s.zahllast).toBe(0);
  });

  it("übrige Vorsteuer und Entnahmen gehen wie in der echten Rechnung ein", () => {
    const s = schattenZahllast({ ...base, q: 1, uebrigeVorsteuer: 10, entnahmeUst: 5, echteZahllast: 100 });
    expect(s.zahllast).toBeCloseTo((1190 - 595) * IN_GROSS + 5 - 10, 2);
    expect(s.unterschied).toBeCloseTo(s.zahllast - 100, 2);
  });
});

describe("Quartalszeile", () => {
  const id = { year: 2027, q: 2 };
  const orders = [{ day: "2027-04-10", revenue: 1100, shipping: 90, ebayFees: 0, country: "DE" }];
  const vouchers = [
    { day: "2027-04-05", kind: "haendler", amount: 400, rate: 19 },
    { day: "2027-05-05", kind: "display", amount: 195, rate: 19 },
    { day: "2027-05-06", kind: "verpackung", amount: 11.9, rate: 19 },
  ];
  const echt = computeQuarter(id, orders, vouchers);
  const vstBelege = (595 * 19) / 119;
  const roh = { id, echt, euerWare: [(400 * 100) / 119, (195 * 100) / 119, null], forecastWare: [0, 0, 0], belegeMitRechnung: [400, 195, 0], vorsteuerAusBelegen: vstBelege, qAnnahme: 0.5, faktor: 1 };

  it("bei q = 1 und ohne Privatware gleich der echten Zahllast", () => {
    const z = differenzQuartal(roh);
    expect(z.qQuelle).toBe("belege");
    expect(z.schatten.q).toBe(1);
    expect(z.schatten.zahllast).toBeCloseTo(echt.zahllast, 2);
    expect(z.schatten.unterschied).toBeCloseTo(0, 2);
  });

  it("ohne EÜR gilt die Annahme aus dem Forecast, Wareneinkauf aus dem Forecast", () => {
    const z = differenzQuartal({ ...roh, euerWare: [null, null, null], forecastWare: [200, 200, 200], belegeMitRechnung: [0, 0, 0], vorsteuerAusBelegen: 0 });
    expect(z.qQuelle).toBe("annahme");
    expect(z.schatten.q).toBe(0.5);
    expect(z.wareneinkauf).toBe(600);
  });

  it("Quartal ohne Umsatz und ohne EÜR hat keine Daten", () => {
    const leer = computeQuarter({ year: 2027, q: 3 }, [], []);
    const z = differenzQuartal({ ...roh, id: { year: 2027, q: 3 }, echt: leer, euerWare: [null, null, null], forecastWare: [100, 100, 100], belegeMitRechnung: [0, 0, 0], vorsteuerAusBelegen: 0 });
    expect(z.hatDaten).toBe(false);
  });

  it("Jahressumme zählt nur Quartale mit Daten, laufendes Quartal hochgerechnet", () => {
    const a = differenzQuartal(roh);
    const b = differenzQuartal({ ...roh, faktor: 2 });
    const leer = computeQuarter({ year: 2027, q: 3 }, [], []);
    const c = differenzQuartal({ ...roh, id: { year: 2027, q: 3 }, echt: leer, euerWare: [null, null, null], belegeMitRechnung: [0, 0, 0], vorsteuerAusBelegen: 0 });
    const j = summiereJahr([a, b, c]);
    expect(j.mitDaten).toBe(2);
    // R2: einmalige Beleg-Vorsteuer wird nicht mit hochgerechnet, daher Summe der Quartals-Hochrechnungen statt „Zahllast × 3“
    expect(j.schattenSumme).toBeCloseTo(a.schattenHoch + b.schattenHoch, 1);
    expect(j.echtSumme).toBeCloseTo(a.echtHoch + b.echtHoch, 1);
    expect(j.jahresVerrechnung).toBeCloseTo(0, 2);
  });
});

describe("R8: Verrechnung der Gesamtdifferenz über das Jahr", () => {
  const mk = (id: { year: number; q: number }, umsatz: number, ware: number) => {
    const echt = computeQuarter(id, [], []);
    return differenzQuartal({ id, echt: { ...echt, gross: umsatz, ustUmsatz: 0 }, euerWare: [ware / 1.19, null, null], forecastWare: [0, 0, 0], belegeMitRechnung: [0, 0, 0], vorsteuerAusBelegen: 0, qAnnahme: 0, faktor: 1 });
  };
  it("ein Verlust-Quartal mindert die Differenz des Jahres, die Karte spart gegenüber der Quartalssumme", () => {
    const a = mk({ year: 2027, q: 1 }, 1190, 595); // Differenz +595
    const b = mk({ year: 2027, q: 2 }, 100, 495); // Differenz −395
    const j = summiereJahr([a, b]);
    expect(j.jahresVerrechnung).toBeLessThan(0);
    expect(j.schattenSumme).toBeLessThan(j.quartale.reduce((s, q) => s + q.schattenHoch, 0));
  });
});
