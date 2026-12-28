import { describe, expect, it } from "vitest";
import { berechneDisplayErgebnis, einsatzVon, type DisplayArtikel, type DisplayKauf } from "./displayErgebnis";
import { KOSTEN_STANDARD } from "./setAuswertung";

const T = (iso: string) => new Date(`${iso}T12:00:00+01:00`).getTime();
const kauf = (o: Partial<DisplayKauf> = {}): DisplayKauf => ({ id: "k1", set: "TEST", datum: "2027-01-05", anzahl: 4, preisGesamt: 119, ustRechnung: true, ...o });
const art = (id: string, o: Partial<DisplayArtikel> = {}): DisplayArtikel => ({ id, set: "TEST", name: id, angelegtMs: T("2027-01-06"), ek: null, stock: 0, preis: null, ...o });

describe("berechneDisplayErgebnis", () => {
  it("rechnet Einsatz netto bei USt-Rechnung, sonst brutto", () => {
    expect(einsatzVon({ preisGesamt: 119, ustRechnung: true })).toBe(100);
    expect(einsatzVon({ preisGesamt: 119, ustRechnung: false })).toBe(119);
  });
  it("zählt nur Karten ohne EK, die nach dem Kauf angelegt wurden, und nur Verkäufe ab Kauftag", () => {
    const arts = [art("neu"), art("alt", { angelegtMs: T("2026-11-01") }), art("ek", { ek: 3 })];
    const verk = [
      { articleId: "neu", soldAt: T("2027-01-10"), qty: 1, unitPrice: 50 },
      { articleId: "neu", soldAt: T("2027-01-02"), qty: 1, unitPrice: 999 },
      { articleId: "alt", soldAt: T("2027-01-12"), qty: 1, unitPrice: 20 },
      { articleId: "ek", soldAt: T("2027-01-12"), qty: 1, unitPrice: 10 },
    ];
    const [s] = berechneDisplayErgebnis([kauf()], arts, verk, {}, KOSTEN_STANDARD).sets;
    expect(s.umsatzBrutto).toBe(50);
    expect(s.zaehlendeArtikel).toBe(1);
    expect(s.draussen.map((d) => d.id).sort()).toEqual(["alt", "ek"]);
    expect(s.draussenUmsatz).toBe(30);
  });
  it("schließt Karten mit Vermerk „aus privater Sammlung“ aus, auch wenn sie nach dem Kauf angelegt wurden", () => {
    const arts = [art("p", { privatVermerk: "fest" }), art("c", { privatVermerk: "code" }), art("d")];
    const verk = ["p", "c", "d"].map((id) => ({ articleId: id, soldAt: T("2027-01-12"), qty: 1, unitPrice: 10 }));
    const a = berechneDisplayErgebnis([kauf()], arts, verk, { c: "display" }, KOSTEN_STANDARD).sets[0];
    expect(a.umsatzBrutto).toBe(20);
    expect(a.draussen.map((d) => d.id)).toEqual(["p"]);
  });
  it("Handzuordnung geht vor", () => {
    const arts = [art("alt", { angelegtMs: T("2026-11-01") }), art("neu")];
    const verk = [{ articleId: "alt", soldAt: T("2027-01-12"), qty: 1, unitPrice: 20 }, { articleId: "neu", soldAt: T("2027-01-12"), qty: 1, unitPrice: 20 }];
    const a = berechneDisplayErgebnis([kauf()], arts, verk, { alt: "display", neu: "privat" }, KOSTEN_STANDARD).sets[0];
    expect(a.umsatzBrutto).toBe(20);
    expect(a.draussen.map((d) => d.id)).toEqual(["neu"]);
  });
  it("meldet bezahlt am, sobald das Netto den Einsatz deckt, und deckt den ältesten Kauf zuerst", () => {
    const arts = [art("a")];
    const verk = [
      { articleId: "a", soldAt: T("2027-01-10"), qty: 1, unitPrice: 100 },
      { articleId: "a", soldAt: T("2027-01-20"), qty: 1, unitPrice: 100 },
    ];
    const k = [kauf({ id: "k1", preisGesamt: 40, ustRechnung: false }), kauf({ id: "k2", datum: "2027-01-08", preisGesamt: 40, ustRechnung: false })];
    const [s] = berechneDisplayErgebnis(k, arts, verk, {}, KOSTEN_STANDARD).sets;
    expect(s.kaeufe[0].bezahltAm).toBe("2027-01-10");
    expect(s.kaeufe[0].tageBisBezahlt).toBe(5);
    expect(s.kaeufe[1].bezahltAm).toBe("2027-01-20");
    expect(s.einsatz).toBe(80);
  });
  it("storniert zählt nicht, fehlender Einkauf wird gemeldet, nicht geschätzt", () => {
    const arts = [art("a"), art("b", { set: "OHNE" })];
    const verk = [{ articleId: "a", soldAt: T("2027-01-10"), qty: 1, unitPrice: 10 }, { articleId: "b", soldAt: T("2027-01-10"), qty: 2, unitPrice: 5 }];
    const r = berechneDisplayErgebnis([kauf({ storniert: true })], arts, verk, {}, KOSTEN_STANDARD);
    expect(r.sets).toHaveLength(0);
    expect(r.einkaufFehlt.map((f) => f.set).sort()).toEqual(["OHNE", "TEST"]);
  });
  it("wertet den Bestand zum Angebotspreis", () => {
    const [s] = berechneDisplayErgebnis([kauf()], [art("a", { stock: 3, preis: 5 }), art("b", { stock: 2 })], [], {}, KOSTEN_STANDARD).sets;
    expect(s.bestandStueck).toBe(5);
    expect(s.bestandWertBrutto).toBe(15);
    expect(s.bestandOhnePreis).toBe(2);
  });
});
