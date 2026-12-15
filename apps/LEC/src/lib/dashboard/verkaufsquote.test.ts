import { describe, expect, it } from "vitest";
import { baueKurve, berechneVerkaufsquote, datumAusKurve, kurvenFehler, ordneZu, quote, spaeteQuote, TAG_MS, type QuoteArtikel } from "./verkaufsquote";

const now = new Date("2026-12-15T00:00:00Z");
const tage = (n: number) => new Date(now.getTime() - n * TAG_MS);

describe("Kurve Artikelnummer → Einstelldatum", () => {
  it("glättet Ausreißer monoton und interpoliert linear", () => {
    const k = baueKurve([
      { itemId: 100, ms: 0 },
      { itemId: 200, ms: 300 },
      { itemId: 300, ms: 100 },
      { itemId: 400, ms: 400 },
    ]);
    const ms = k.map((p) => p.ms);
    expect(ms).toEqual([...ms].sort((a, b) => a - b));
    expect(datumAusKurve(k, 100)).toBe(0);
    expect(datumAusKurve(k, 350)).toBe(300);
  });
  it("außerhalb des bekannten Bereichs: offen", () => {
    const k = baueKurve([
      { itemId: 100, ms: 0 },
      { itemId: 200, ms: 100 },
    ]);
    expect(datumAusKurve(k, 50)).toBeNull();
    expect(datumAusKurve(k, 250)).toBeNull();
  });
  it("Fehler bei linearer Reihe ist 0", () => {
    const p = Array.from({ length: 10 }, (_, i) => ({ itemId: 1000 + i * 10, ms: i * 10 * TAG_MS }));
    expect(kurvenFehler(p)?.median).toBe(0);
  });
});

const art = (id: string, o: Partial<QuoteArtikel>): QuoteArtikel => ({ id, preis: 4.99, startExakt: null, itemIds: [], verkaeufe: [], ...o });

describe("Quote", () => {
  it("zählt nur Artikel, die lange genug eingestellt sind", () => {
    const z = ordneZu(
      [
        art("a", { startExakt: tage(100), verkaeufe: [tage(80)] }), // Tag 20
        art("b", { startExakt: tage(100), verkaeufe: [tage(30)] }), // Tag 70
        art("c", { startExakt: tage(100) }), // nie
        art("d", { startExakt: tage(10), verkaeufe: [tage(5)] }), // zu jung für 30
      ],
      [],
    );
    expect(quote(z.verlaeufe, 30, now.getTime())).toEqual({ basis: 3, verkauft: 1, quote: 1 / 3 });
    expect(quote(z.verlaeufe, 90, now.getTime())).toEqual({ basis: 3, verkauft: 2, quote: 2 / 3 });
    expect(quote(z.verlaeufe, 365, now.getTime()).basis).toBe(0);
  });
  it("älteres Angebot (kleinere Nummer) schlägt das exakte Datum; Verkauf vor dem Start zählt nicht mit", () => {
    const kurve = baueKurve([
      { itemId: 1000, ms: tage(400).getTime() },
      { itemId: 2000, ms: tage(100).getTime() },
    ]);
    const z = ordneZu(
      [
        art("alt", { startExakt: tage(100), itemIds: ["1000", "2000"].map((x) => x.padStart(10, "0")) }),
        art("falsch", { startExakt: tage(50), verkaeufe: [tage(200)] }),
        art("ohne", {}),
      ],
      kurve,
    );
    expect(z.verlaeufe.map((v) => v.quelle)).toEqual(["geschaetzt"]);
    expect(z.verkaufVorStart).toBe(1);
    expect(z.ohneDatum).toBe(1);
  });
  it("späte Verkäufe nach X Tagen ohne Verkauf", () => {
    const z = ordneZu(
      [
        art("früh", { startExakt: tage(800), verkaeufe: [tage(790)] }),
        art("spät", { startExakt: tage(800), verkaeufe: [tage(300)] }), // Tag 500
        art("nie", { startExakt: tage(800) }),
      ],
      [],
    );
    expect(spaeteQuote(z.verlaeufe, 365, 730, now.getTime())).toEqual({ basis: 2, verkauft: 1, quote: 0.5 });
  });
  it("Preisklassen", () => {
    const r = berechneVerkaufsquote(
      [art("a", { startExakt: tage(100), preis: 4.99, verkaeufe: [tage(90)] }), art("b", { startExakt: tage(100), preis: 20 })],
      [],
      now,
    );
    expect(r.preis[0].zellen[0]).toEqual({ basis: 1, verkauft: 1, quote: 1 });
    expect(r.preis[2].zellen[0]).toEqual({ basis: 1, verkauft: 0, quote: 0 });
    expect(r.gesamt.medianTage).toBe(10);
  });
});
