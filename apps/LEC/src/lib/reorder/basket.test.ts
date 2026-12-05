import { describe, expect, it } from "vitest";
import { baueKorb, KORB_REGEL, korbStand, korbTextliste, leerSeitTagen, type KorbArtikel } from "./basket";

const art = (o: Partial<KorbArtikel> = {}): KorbArtikel => ({ id: "a1", nameRaw: "Yu-Gi-Oh! Blauäugiger weißer Drache", setCode: "LOB-DE001", qty: 1, ek: 1, grund: "reichweite", units365: 2, stock: 1, leerSeitTagen: null, cardmarketUrl: null, nachkaufPreis: null, ...o });
const viele = (n: number, o: Partial<KorbArtikel> = {}) => Array.from({ length: n }, (_, i) => art({ id: `a${i}`, nameRaw: `Karte ${i}`, ...o }));

describe("Regel „Korb bestellen“", () => {
  it("Positionen: 4 nicht, 5 ja", () => {
    expect(baueKorb(viele(4)).entscheidung.bestellen).toBe(false);
    const k = baueKorb(viele(5));
    expect(k.entscheidung).toEqual({ bestellen: true, grund: "5 Positionen" });
  });
  it("Summe: 19,99 € nicht, 20 € ja", () => {
    expect(baueKorb([art({ qty: 1, ek: 19.99 })]).entscheidung.bestellen).toBe(false);
    const k = baueKorb([art({ qty: 2, ek: 10 })]);
    expect(k.entscheidung).toEqual({ bestellen: true, grund: "20,00 €" });
  });
  it("Renner: 7 Tage leer nicht, 8 Tage ja (mit Grund)", () => {
    const renner = (tage: number) => art({ nameRaw: "Yu-Gi-Oh! Ash Blossom", units365: 4, stock: 0, grund: "ausverkauft", leerSeitTagen: tage });
    expect(baueKorb([renner(7)]).entscheidung.bestellen).toBe(false);
    expect(baueKorb([renner(8)]).entscheidung).toEqual({ bestellen: true, grund: "Renner Ash Blossom seit 8 Tagen leer" });
  });
  it("kein Renner unter 4 Stück, auch wenn lange leer", () => {
    expect(baueKorb([art({ units365: 3, stock: 0, leerSeitTagen: 30 })]).entscheidung.bestellen).toBe(false);
  });
  it("leerer Korb: nichts fällig", () => {
    expect(baueKorb([]).entscheidung).toEqual({ bestellen: false, grund: "nichts fällig" });
  });
  it("nennt bei „noch nicht“ die Grenzen", () => {
    expect(baueKorb([art({ qty: 2, ek: 3 })]).entscheidung.grund).toBe("erst ab 5 Positionen oder 20 € (jetzt 1 Position, 6,00 €)");
  });
});

describe("Kennzahlen", () => {
  it("Positionen, Stück, Summe, Porto", () => {
    const k = baueKorb([art({ id: "a", qty: 3, ek: 1.5 }), art({ id: "b", qty: 2, ek: 4 }), art({ id: "c", qty: 1, ek: null })]).kennzahlen;
    // 12,50 € ÷ 10,71 € je Beleg = 2 Verkäufer angenommen, höchstens 3 (jede Position einer), mindestens 1
    expect(k).toMatchObject({ positionen: 3, stueck: 6, summe: 12.5, ohneEk: 1, verkaeuferAngenommen: 2, portoEinzeln: 3.45, portoGebuendelt: 2.3, portoGebuendeltMin: KORB_REGEL.portoJeBestellung, portoErsparnis: 1.15, portoErsparnisMax: 2.3 });
  });
  it("Porto je Verkäufer, nicht eine Bestellung (R10): Korb mit 8 Positionen à 2 €", () => {
    const k = baueKorb(viele(8, { qty: 1, ek: 2 })).kennzahlen;
    // 16 € ÷ 10,71 € = 2 Verkäufer angenommen: 2,30 € statt 9,20 € einzeln, Ersparnis ca. 6,90 € (höchstens 8,05 € bei einem Verkäufer)
    expect(k).toMatchObject({ verkaeuferAngenommen: 2, portoEinzeln: 9.2, portoGebuendelt: 2.3, portoErsparnis: 6.9, portoErsparnisMax: 8.05 });
  });
  it("fehlender EK: Marktwert als Näherung in der Summe", () => {
    const k = baueKorb([art({ id: "a", qty: 2, ek: null, ekSchaetzung: 3 }), art({ id: "b", qty: 1, ek: null })]).kennzahlen;
    expect(k).toMatchObject({ summe: 6, geschaetzt: 1, ohneEk: 1 });
  });
  it("leerer Korb ohne Porto", () => {
    expect(baueKorb([]).kennzahlen).toMatchObject({ positionen: 0, portoEinzeln: 0, portoGebuendelt: 0, portoErsparnis: 0 });
  });
  it("Positionen nach Summe absteigend", () => {
    const k = baueKorb([art({ id: "a", ek: 1 }), art({ id: "b", ek: 9 })]);
    expect(k.positionen.map((p) => p.id)).toEqual(["b", "a"]);
  });
});

describe("Textliste", () => {
  it("eine Zeile je Position, ohne Vorsatz, Setcode in Klammern", () => {
    const k = baueKorb([art({ qty: 2, nameRaw: "Yu-Gi-Oh!  Blauäugiger weißer Drache", setCode: "LOB-DE001", ek: 5 }), art({ id: "b", qty: 1, nameRaw: "Yu-Gi-Oh! Dunkler Magier", setCode: null, ek: 1 })]);
    expect(korbTextliste(k.positionen)).toBe("2 Blauäugiger weißer Drache (LOB-001)\n1 Dunkler Magier");
  });
  it("Pack × Menge, ohne 3x-Vorsatz und ohne doppelten Setcode (R11)", () => {
    const k = baueKorb([art({ qty: 2, nameRaw: "3x Yu-Gi-Oh! TOCH-DE029 Schwarz Glänzender Soldat Common NM, DE", setCode: "TOCH-DE029", ek: 3 })]);
    // 2 Packs à 3 = 6 Einzelkarten
    expect(korbTextliste(k.positionen)).toBe("6 Schwarz Glänzender Soldat (TOCH-029)");
  });
});

describe("Tage ohne Bestand", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  it("aus der letzten Bewegung auf 0", () => {
    const moves = [
      { at: "2026-11-01T00:00:00Z", before: 3, after: 0 },
      { at: "2026-11-05T00:00:00Z", before: 0, after: 2 },
      { at: "2026-12-01T12:00:00Z", before: 2, after: 0 },
    ];
    expect(leerSeitTagen(0, moves, null, now)).toBe(9);
  });
  it("ohne Bewegung ab dem letzten Verkauf; mit Bestand null", () => {
    expect(leerSeitTagen(0, [], "2026-12-03T12:00:00Z", now)).toBe(7);
    expect(leerSeitTagen(2, [], "2026-12-03T12:00:00Z", now)).toBeNull();
    expect(leerSeitTagen(0, [], null, now)).toBeNull();
  });
});

describe("Stand für den Morgenbericht", () => {
  it("nur wenn der Korb bestellt werden soll", () => {
    expect(korbStand(baueKorb(viele(2)))).toBeNull();
    expect(korbStand(baueKorb(viele(5)))).toEqual({ positionen: 5, summe: 5, grund: "5 Positionen" });
  });
});
