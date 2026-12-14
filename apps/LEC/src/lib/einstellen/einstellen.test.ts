import { describe, expect, it } from "vitest";
import { baueTitel, einstiegAus, marktwertVon, preisVorschlag, TITEL_MAX } from "./einstellen";
import { LIVE_COST_SETTINGS, withUmsatzsteuer } from "../pricing/costSettings";
import { REGEL_UST } from "../tax/regime";
import type { CmPrice } from "../market/catalog";

const preis = (o: Partial<CmPrice> = {}): CmPrice => ({ idProduct: 1, avg: null, low: 0.5, trend: 2, avg1: 2, avg7: 2, avg30: 2, ...o });

describe("Titel", () => {
  it("Chris' Muster: Yu-Gi-Oh! CODE Name Seltenheit Zustand Auflage", () => {
    expect(baueTitel({ code: "ra03-de052", name: "Wiedergeburt", seltenheit: "Secret Rare", zustand: "NM", auflage: "1st", pack: 1 })).toBe(
      "Yu-Gi-Oh! RA03-DE052 Wiedergeburt Secret Rare NM 1st",
    );
    expect(baueTitel({ code: "BACH-DE051", name: "Ultimative Fusion", seltenheit: "Super Rare", zustand: "NM", auflage: "1st", pack: 3 })).toBe(
      "3x Yu-Gi-Oh! BACH-DE051 Ultimative Fusion Super Rare NM 1st",
    );
    expect(baueTitel({ code: "RA03-DE266", name: "Palladiumorakel Mahad", seltenheit: "Quarter Century Secret Rare", zustand: "NM", auflage: "1st", pack: 1 })).toBe(
      "Yu-Gi-Oh! RA03-DE266 Palladiumorakel Mahad 25th QCSCR NM 1st",
    );
  });
  it("zu lang: erst Seltenheit kürzen, dann Yu-Gi-Oh! weg, nie über 80 Zeichen", () => {
    const lang = baueTitel({ code: "RA03-DE029", name: "Herr des himmlischen Gefängnisses und noch mehr Text", seltenheit: "Platinum Secret Rare", zustand: "NM", auflage: "1st", pack: 1 });
    expect(lang.length).toBeLessThanOrEqual(TITEL_MAX);
    expect(lang).toContain("Platinum SecR");
    const sehrLang = baueTitel({ code: "RA03-DE029", name: "A".repeat(90), seltenheit: "Ultra Rare", zustand: "NM", auflage: "Limitiert", pack: 3 });
    expect(sehrLang.length).toBeLessThanOrEqual(TITEL_MAX);
  });
});

describe("Marktwert und Einstieg", () => {
  it("Marktwert = Mittel aus Trend, Ø 1, Ø 7, Ø 30 (ohne „ab“), mal Zustand und Pack; EK zählt doppelt", () => {
    expect(marktwertVon(preis({ trend: 4, avg1: 2, avg7: 2, avg30: 4, low: 0.1 }), 1, "NM", null)).toBeCloseTo(3);
    expect(marktwertVon(preis(), 3, "GD", null)).toBeCloseTo(2 * 3 * 0.7);
    expect(marktwertVon(preis(), 1, "NM", 5)).toBeCloseTo((2 * 4 + 10) / 6);
    expect(marktwertVon(preis({ trend: null, avg1: null, avg7: null, avg30: null }), 1, "NM", null)).toBeNull();
  });
  it("Einstieg in der unteren Hälfte, x,99, nie unter dem Minimum und nie unter 4,99 €", () => {
    expect(einstiegAus(10.2, 14)).toBe(10.99);
    expect(einstiegAus(10.5, 10.9)).toBe(10.99);
    expect(einstiegAus(4.99, 4.99)).toBe(4.99);
    const e = einstiegAus(20, 30);
    expect(e).toBeGreaterThanOrEqual(20);
    expect(e).toBeLessThanOrEqual(25);
    expect(Math.round((e % 1) * 100)).toBe(99);
  });
  it("Vorschlag: Spanne um den Marktwert, Einstieg x,99 in der Spanne, Marge und Gewinn positiv", () => {
    const settings = withUmsatzsteuer(LIVE_COST_SETTINGS, REGEL_UST);
    const v = preisVorschlag(preis({ trend: 6, avg1: 6, avg7: 6, avg30: 6 }), { pack: 1, zustand: "NM", ek: null }, settings, null);
    expect(v).not.toBeNull();
    expect(v!.marktwert).toBe(6);
    expect(v!.einstieg).toBeGreaterThanOrEqual(v!.spanne.min - 1e-9);
    expect(v!.einstieg).toBeLessThanOrEqual(Math.max(v!.spanne.opt, v!.spanne.min) + 1);
    expect(Math.round((v!.einstieg % 1) * 100)).toBe(99);
    expect(v!.marge).toBeGreaterThan(0.2);
    expect(v!.gewinn).toBeGreaterThan(0);
    // Teure Karte ohne EK: gerechnet mit EK 25 € (Einmalverkauf), Marge positiv
    const teuer = preisVorschlag(preis({ trend: 45, avg1: 45, avg7: 45, avg30: 45 }), { pack: 1, zustand: "NM", ek: null }, settings, null)!;
    expect(teuer.ekRechnung).toBe(25);
    expect(teuer.marge).toBeGreaterThan(0);
    // Billige Karte: Mindestpreis 4,99 €
    expect(preisVorschlag(preis({ trend: 0.2, avg1: 0.2, avg7: 0.2, avg30: 0.2 }), { pack: 1, zustand: "NM", ek: null }, settings, null)!.einstieg).toBe(4.99);
  });
});
