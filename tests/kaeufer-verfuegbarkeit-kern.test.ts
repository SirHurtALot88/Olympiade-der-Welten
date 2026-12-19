import { describe, expect, it } from "vitest";
import {
  KV_ABSCHLAG_MAX,
  KV_BODEN_ABGABEDRUCK,
  kvAbgabeAbschlag,
  kvAbgabedruck,
  kvAufpreis,
  kvBedeutung,
  kvErsatzGrenze,
  kvGelegenheitSchwelle,
  kvIstGelegenheitsPreis,
  kvVerfuegbarkeitPreis,
} from "@/lib/ai/kaeufer-verfuegbarkeit-kern";

describe("KB1b Kern: Verfügbarkeit und Preis", () => {
  it("nicht gelistet: Aufpreis 20 % bis 40 % mit der Bedeutung", () => {
    expect(kvAufpreis(0)).toBeCloseTo(0.2, 6);
    expect(kvAufpreis(1)).toBeCloseTo(0.4, 6);
    expect(kvAufpreis(0.5)).toBeCloseTo(0.3, 6);
    const p = kvVerfuegbarkeitPreis({ richtpreis: 20, marktwert: 40, zuHaben: false, abgabedruck: 1, bedeutung: 1 });
    expect(p.preis).toBeCloseTo(28, 2);
    // Abgabedruck wirkt nur bei gelisteten Spielern.
  });

  it("gelistet ohne Druck: kein Abschlag, kein Zuschlag", () => {
    expect(kvAbgabeAbschlag(0)).toBe(0);
    const p = kvVerfuegbarkeitPreis({ richtpreis: 20, marktwert: 40, zuHaben: true, abgabedruck: 0, bedeutung: 1 });
    expect(p).toEqual({ preis: 20, faktor: 1 });
  });

  it("Abschlag wächst stetig mit dem Druck und ist bei 50 % gedeckelt", () => {
    expect(kvAbgabeAbschlag(0.25)).toBeCloseTo(0.2, 6);
    expect(kvAbgabeAbschlag(0.5)).toBeCloseTo(0.3, 6);
    expect(kvAbgabeAbschlag(1)).toBeCloseTo(KV_ABSCHLAG_MAX, 6);
    expect(kvAbgabeAbschlag(5)).toBeCloseTo(KV_ABSCHLAG_MAX, 6);
    let letzter = 0;
    for (let a = 0.01; a <= 1; a += 0.01) {
      const wert = kvAbgabeAbschlag(a);
      expect(wert).toBeGreaterThanOrEqual(letzter);
      letzter = wert;
    }
  });

  it("Boden 0,25 × MW bei Abgabedruck: nie darunter, nie über dem normalen Richtpreis", () => {
    // Richtpreis 0,5 × MW (lange Laufzeit), Druck 1: 0,25 × MW.
    const p = kvVerfuegbarkeitPreis({ richtpreis: 20, marktwert: 40, zuHaben: true, abgabedruck: 1, bedeutung: 0 });
    expect(p.preis).toBeCloseTo(10, 2);
    expect(p.preis).toBeGreaterThanOrEqual(KV_BODEN_ABGABEDRUCK * 40 - 1e-9);
    // Normaler Richtpreis schon unter dem Boden (kurzer Vertrag): bleibt, wird nie angehoben.
    const kurz = kvVerfuegbarkeitPreis({ richtpreis: 6, marktwert: 40, zuHaben: true, abgabedruck: 1, bedeutung: 0 });
    expect(kurz.preis).toBe(6);
  });

  it("Bedeutung: Stamm und Tiefe, 0 bis 1", () => {
    expect(kvBedeutung(0, 14)).toBeLessThan(0.25);
    expect(kvBedeutung(10, 14)).toBe(1);
    expect(kvBedeutung(5, 14)).toBeCloseTo(0.5, 6);
    // Knapper Kader hebt die Bedeutung auch ohne Stamm.
    expect(kvBedeutung(0, 9)).toBeGreaterThan(kvBedeutung(0, 14));
  });
});

describe("KB1b Kern: Abgabedruck nur für Überzählige", () => {
  const basis = { ueberzaehlig: 1, kader: 12, kaderMax: 16, gehaltSumme: 50, kasse: 80, rücklage: 20 };
  it("ohne Überzähligkeit nie Druck, egal wie schlecht es dem Verkäufer geht", () => {
    expect(kvAbgabedruck({ ...basis, ueberzaehlig: 0, kader: 20, kasse: 1 })).toBe(0);
  });
  it("der höchste Grund zählt", () => {
    expect(kvAbgabedruck(basis)).toBeCloseTo(0.4, 6);
    expect(kvAbgabedruck({ ...basis, kader: 16 })).toBeCloseTo(0.7, 6);
    expect(kvAbgabedruck({ ...basis, kader: 17 })).toBe(1);
    expect(kvAbgabedruck({ ...basis, gehaltSumme: 200 })).toBeCloseTo(0.8, 6);
    expect(kvAbgabedruck({ ...basis, kasse: 10 })).toBe(1);
  });
  it("halb überzählig dämpft", () => {
    expect(kvAbgabedruck({ ...basis, ueberzaehlig: 0.5, kasse: 10 })).toBeCloseTo(0.5, 6);
  });
});

describe("KB1b Kern: Ersatz-Deckel", () => {
  it("ohne Alternative gilt N voll (einzigartiger Star)", () => {
    expect(kvErsatzGrenze(70, [])).toEqual({ grenze: 70, ersatz: null });
    // Alternative unter 80 % des Nutzens zählt nicht.
    expect(kvErsatzGrenze(70, [{ n: 50, preis: 20 }]).grenze).toBe(70);
  });
  it("Mittelfeld: die billige Alternative mit ähnlichem Nutzen hält die Zahlungsbereitschaft nahe ihrem Preis", () => {
    const e = kvErsatzGrenze(40, [{ n: 38, preis: 22 }]);
    expect(e.grenze).toBeCloseTo(22 + 0.5 * 2, 2);
    expect(e.ersatz?.preis).toBe(22);
  });
  it("die günstigste Obergrenze unter mehreren Alternativen gewinnt", () => {
    const e = kvErsatzGrenze(40, [{ n: 36, preis: 30 }, { n: 33, preis: 20 }]);
    expect(e.grenze).toBeCloseTo(20 + 0.5 * 7, 2);
  });
  it("eine bessere und billigere Alternative drückt den Deckel unter ihren Preis", () => {
    const e = kvErsatzGrenze(40, [{ n: 50, preis: 25 }]);
    expect(e.grenze).toBeLessThan(25);
  });
});

describe("KB1b Kern: Gelegenheitskauf", () => {
  it("Schwelle sinkt um 15 %, positiv wie negativ", () => {
    expect(kvGelegenheitSchwelle(10)).toBeCloseTo(8.5, 6);
    expect(kvGelegenheitSchwelle(-10)).toBeCloseTo(-11.5, 6);
    expect(kvGelegenheitSchwelle(0)).toBe(0);
  });
  it("Gelegenheitspreis unter 80 % des normalen Richtpreises", () => {
    expect(kvIstGelegenheitsPreis(15.9, 20)).toBe(true);
    expect(kvIstGelegenheitsPreis(16, 20)).toBe(false);
    expect(kvIstGelegenheitsPreis(10, 0)).toBe(false);
  });
});
