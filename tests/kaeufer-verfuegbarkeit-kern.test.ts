import { describe, expect, it } from "vitest";
import {
  kvAufpreis,
  kvBedeutung,
  kvErsatzGrenze,
  kvGelegenheitSchwelle,
  kvIstGelegenheitsPreis,
  kvVerfuegbarkeitPreis,
} from "@/lib/ai/kaeufer-verfuegbarkeit-kern";

describe("KB1b Kern: Verfügbarkeit und Preis", () => {
  it("nicht gelistet: Aufpreis 20 % bis 40 % mit der Bedeutung, auf den Richtpreis ohne Abgabedruck", () => {
    expect(kvAufpreis(0)).toBeCloseTo(0.2, 6);
    expect(kvAufpreis(1)).toBeCloseTo(0.4, 6);
    expect(kvAufpreis(0.5)).toBeCloseTo(0.3, 6);
    const p = kvVerfuegbarkeitPreis({ richtpreis: 14, richtpreisOhneDruck: 20, zuHaben: false, bedeutung: 1 });
    expect(p.preis).toBeCloseTo(28, 2);
    expect(p.faktor).toBeCloseTo(2, 2);
  });

  it("zu haben: der Richtpreis der Ablöse gilt unverändert (Abgabedruck steckt schon darin, kein zweiter Abschlag)", () => {
    const p = kvVerfuegbarkeitPreis({ richtpreis: 14, richtpreisOhneDruck: 20, zuHaben: true, bedeutung: 1 });
    expect(p).toEqual({ preis: 14, faktor: 1 });
  });

  it("Bedeutung: Stamm und Tiefe, 0 bis 1", () => {
    expect(kvBedeutung(0, 14)).toBeLessThan(0.25);
    expect(kvBedeutung(10, 14)).toBe(1);
    expect(kvBedeutung(5, 14)).toBeCloseTo(0.5, 6);
    // Knapper Kader hebt die Bedeutung auch ohne Stamm.
    expect(kvBedeutung(0, 9)).toBeGreaterThan(kvBedeutung(0, 14));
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
