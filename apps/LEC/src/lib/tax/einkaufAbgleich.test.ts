import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { abgleichJahr, abgleichMonat, type AbgleichMonatInput } from "./einkaufAbgleich";
import { loadEinkaufAbgleich, vorjahrKey } from "./einkaufAbgleichLoad";

const T = 30_000;
const leer = (month: string, p: Partial<AbgleichMonatInput> = {}): AbgleichMonatInput => ({ month, euer: null, belege19: 0, lec25a: 0, lec19: 0, lecOhneTopf: 0, ohneEk: 0, ...p });

describe("Abgleich Wareneinkauf EÜR gegen LEC", () => {
  it("alles passt: anrechenbar = § 25a laut beiden", () => {
    const j = abgleichJahr([leer("2026-11", { euer: 400, lec25a: 400 })]);
    expect(j).toMatchObject({ euer25a: 400, lec25a: 400, anrechenbar: 400, fehltInLec: 0, ohneEuer: 0, steuerHoechstensZuViel: 0 });
    expect(j.monate[0].ok).toBe(true);
  });

  it("EÜR höher (in LEC fehlt ein Zugang): zählt nur LEC, höchstens 19/119 zu viel Steuer", () => {
    const j = abgleichJahr([leer("2026-11", { euer: 450, lec25a: 400 })]);
    expect(j).toMatchObject({ anrechenbar: 400, fehltInLec: 50, steuerHoechstensZuViel: 7.98 });
    expect(j.monate[0]).toMatchObject({ diff25a: 50, ok: false });
  });

  it("LEC höher (kein EÜR-Beleg, Tippfehler): zählt nur die EÜR", () => {
    const j = abgleichJahr([leer("2026-11", { euer: 400, lec25a: 450 })]);
    expect(j).toMatchObject({ anrechenbar: 400, ohneEuer: 50, steuerVermiedenZuWenig: 7.98 });
  });

  it("Händlerrechnung mit USt: gehört in Topf 19, ändert § 25a nicht", () => {
    const j = abgleichJahr([leer("2026-11", { euer: 450, belege19: 50, lec25a: 400, lec19: 50 })]);
    expect(j).toMatchObject({ euer25a: 400, anrechenbar: 400, fehltInLec: 0 });
    expect(j.monate[0].ok).toBe(true);
  });

  it("Monatsverschiebung gleicht sich im Jahr aus", () => {
    const j = abgleichJahr([leer("2027-01", { euer: 100, lec25a: 60 }), leer("2027-02", { euer: 100, lec25a: 140 })]);
    expect(j.monate.map((m) => m.diff25a)).toEqual([40, -40]);
    expect(j).toMatchObject({ anrechenbar: 200, fehltInLec: 0, ohneEuer: 0 });
  });

  it("ab 2027 steht die EÜR netto: Vorsteuer der Belege wird zurückgerechnet", () => {
    // 119 € Händlerrechnung → EÜR netto 100 € + 300 € privat = 400 € eingetragen → brutto 419 €, davon 300 € § 25a
    const m = abgleichMonat(leer("2027-03", { euer: 400, belege19: 119, lec25a: 300, lec19: 119 }));
    expect(m).toMatchObject({ euerBrutto: 419, euer25a: 300, diffGesamt: 0, diff25a: 0, ok: true });
  });

  it("Monate nach dem letzten EÜR-Wert zählen nicht; Einkäufe ohne Topf nie als § 25a", () => {
    const j = abgleichJahr([leer("2026-10", { euer: 300, lecOhneTopf: 300 }), leer("2026-11", { lec25a: 80 })]);
    expect(j).toMatchObject({ bis: "2026-10", euer25a: 300, lec25a: 0, anrechenbar: 0, fehltInLec: 300 });
    expect(j.monate[1].euer25a).toBeNull();
  });

  it("Rest aus EÜR minus Warenwert ist der Versand der Privatkäufe, mit Steuerwirkung 19/119", () => {
    // 80 ct Karte + 1,25 € Versand: EÜR 2,05 €, Artikelwert 0,80 € → 1,25 € Versand
    const j = abgleichJahr([leer("2027-01", { euer: 205, belege19: 0, lec25a: 80 })]);
    expect(j).toMatchObject({ versand: 125, versandQuote: 1.563, anrechenbarMitVersand: 205, anrechenbar: 80, versandSteuer: 19.96 });
  });

  it("laufender Monat ohne EÜR: Versand geschätzt mit der bisherigen Quote, zählt nicht in die Summen", () => {
    const j = abgleichJahr([leer("2027-01", { euer: 130, lec25a: 100 }), leer("2027-02", { lec25a: 50 })]);
    expect(j.monate[0].versandForecast).toBeNull();
    expect(j.monate[1].versandForecast).toBe(15);
    expect(j).toMatchObject({ versand: 30, versandQuote: 0.3, versandForecast: 15, lec25a: 100 });
  });

  it("Startwert: im Vorjahr bezahlt, im Januar angekommen, zählt wie EÜR", () => {
    const ohne = abgleichJahr([leer("2027-01", { euer: 100, lec25a: 140 })]);
    expect(ohne).toMatchObject({ versand: 0, ohneEuer: 40 });
    const mit = abgleichJahr([leer("2027-01", { euer: 100, lec25a: 140 })], 50);
    expect(mit).toMatchObject({ euer25a: 150, versand: 10, ohneEuer: 0, vorjahrBezahlt: 50, anrechenbarMitVersand: 150 });
    // vor dem ersten Abschluss zählt der Startwert noch nicht, wird aber für das Formular gemeldet
    expect(abgleichJahr([leer("2027-01", { lec25a: 10 })], 50)).toMatchObject({ euer25a: 0, vorjahrBezahlt: 50 });
  });
});

describe("Abgleich Wareneinkauf mit Datenbank", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, T);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Lose je Topf als reiner Warenwert (Versand-Durchschnitt nur zum Vergleich), Einkäufe ohne Los ohne Topf, Stichtag-Lose nicht, Startwert", async () => {
    const a = (await db.prisma.article.create({ data: { nameNormalized: "a", nameRaw: "A", stock: 0 } })).id;
    const p = await db.prisma.purchase.create({ data: { articleId: a, date: new Date("2027-01-10T10:00:00Z"), qty: 4, unitEk: 2.5, buyShipping: 1.5, source: "t" } });
    await db.prisma.purchase.create({ data: { articleId: a, date: new Date("2027-01-12T10:00:00Z"), qty: 1, unitEk: 3, source: "t" } });
    await db.prisma.stockLot.create({ data: { articleId: a, topf: "25a", menge: 4, rest: 4, ekBrutto: 2.5, herkunft: "nachkauf", purchaseId: p.id, am: p.date } });
    await db.prisma.stockLot.create({ data: { articleId: a, topf: "19", menge: 2, rest: 2, ekBrutto: null, herkunft: "neu", am: new Date("2027-01-31T23:30:00Z") } });
    await db.prisma.stockLot.create({ data: { articleId: a, topf: "25a", menge: 9, rest: 9, ekBrutto: 1, herkunft: "stichtag", am: new Date("2027-01-01T00:00:00Z") } });
    await db.prisma.taxVoucher.create({ data: { day: "2027-01-20", kind: "haendler", amount: 11.9 } });
    await db.prisma.euerMonat.create({ data: { jahr: 2027, monat: 0, umsatz: 0, wareneinkauf: 20, gebuehren: 0, betriebskosten: 0 } });

    const j = await loadEinkaufAbgleich(db.prisma, 2027);
    expect(j.monate[0]).toMatchObject({ belege19: 11.9, lec25a: 10, versandSchaetzung: 1.5, lec19: 0, lecOhneTopf: 3, ohneEk: 0, euerBrutto: 21.9, euer25a: 10 });
    // Los vom 31.01. 23:30 UTC = 01.02. Berlin
    expect(j.monate[1]).toMatchObject({ lec19: 0, ohneEk: 1 });
    expect(j).toMatchObject({ bis: "2027-01", anrechenbar: 10, ohneEuer: 0, versand: 0, versandSchaetzungLec: 1.5 });

    await db.prisma.appSetting.create({ data: { key: vorjahrKey(2027), value: "4" } });
    expect(await loadEinkaufAbgleich(db.prisma, 2027)).toMatchObject({ vorjahrBezahlt: 4, euer25a: 14, versand: 4, versandSteuer: 0.64 });
  }, T);
});

describe("mögliche fehlende Rechnung", () => {
  it("normaler Einkaufsversand löst keinen Alarm aus, ein fehlendes Display schon", async () => {
    const { fehlendeRechnung } = await import("./einkaufAbgleich");
    expect(fehlendeRechnung(10 * 1.6, 10)).toBe(0);
    expect(fehlendeRechnung(10 * 1.6 + 4, 10)).toBe(0);
    expect(fehlendeRechnung(60 + 16, 10)).toBe(60);
    expect(fehlendeRechnung(0, 0)).toBe(0);
  });
});
