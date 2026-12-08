import { describe, expect, it } from "vitest";
import { bestandJeTopf, planStichtag, steuerartFuer, stichtagTopf, teileZu, topfFuerZugang, VAT_MODE_DIFF, VAT_MODE_REGEL } from "./lots";

const d = (s: string) => new Date(`${s}T12:00:00Z`);

describe("Töpfe: Regeln von Chris (08.12.2026)", () => {
  it("Stichtag: 0 Verkäufe = Display-Ware 19 %, sonst § 25a", () => {
    expect(stichtagTopf(0)).toBe("19");
    expect(stichtagTopf(1)).toBe("25a");
    expect(stichtagTopf(250)).toBe("25a");
  });

  it("Zugang ab 01.01.: neuer Artikel 19, Nachkauf § 25a, Nachkauf mit ausdrücklich 19 % = 19", () => {
    expect(topfFuerZugang({ neuerArtikel: true })).toEqual({ topf: "19", herkunft: "neu" });
    expect(topfFuerZugang({ neuerArtikel: true, ausdruecklich19: false })).toEqual({ topf: "19", herkunft: "neu" });
    expect(topfFuerZugang({ neuerArtikel: false })).toEqual({ topf: "25a", herkunft: "nachkauf" });
    expect(topfFuerZugang({ neuerArtikel: false, ausdruecklich19: true })).toEqual({ topf: "19", herkunft: "nachkauf_19" });
  });

  it("Stichtag-Plan: nur Artikel mit Bestand, Summen je Topf", () => {
    const p = planStichtag([
      { id: "a", name: "A", stock: 3, soldEver: 0, ek: 1.5 },
      { id: "b", name: "B", stock: 2, soldEver: 7, ek: 0.4 },
      { id: "c", name: "C", stock: 0, soldEver: 0, ek: 9 },
      { id: "e", name: "E", stock: 1, soldEver: 1, ek: null },
    ]);
    expect(p.rows.map((r) => [r.id, r.topf])).toEqual([
      ["a", "19"],
      ["b", "25a"],
      ["e", "25a"],
    ]);
    expect(p.summe).toEqual({ "19": { artikel: 1, stueck: 3, ekWert: 4.5 }, "25a": { artikel: 2, stueck: 3, ekWert: 0.8 } });
  });
});

describe("Abgang: zuerst Topf 19, im Topf das älteste Los", () => {
  const lots = [
    { id: "alt25", topf: "25a", rest: 2, ekBrutto: 0.5, am: d("2026-12-31") },
    { id: "neu19", topf: "19", rest: 1, ekBrutto: 1.2, am: d("2027-02-01") },
    { id: "alt19", topf: "19", rest: 1, ekBrutto: 1.0, am: d("2027-01-10") },
  ];

  it("teilt 19 vor 25a zu, älteste zuerst, und rechnet die Reste", () => {
    const { zuteilung, rest } = teileZu(lots, 3);
    expect(zuteilung).toEqual([
      { lotId: "alt19", topf: "19", qty: 1, ek: 1.0 },
      { lotId: "neu19", topf: "19", qty: 1, ek: 1.2 },
      { lotId: "alt25", topf: "25a", qty: 1, ek: 0.5 },
    ]);
    expect(Object.fromEntries(rest)).toEqual({ alt25: 1, neu19: 0, alt19: 0 });
    expect(lots[0].rest).toBe(2);
  });

  it("reichen die Lose nicht, zählt der Rest als 19 ohne Los (lieber zu viel Steuer)", () => {
    const { zuteilung } = teileZu([{ id: "x", topf: "25a", rest: 1, ekBrutto: 2, am: d("2026-12-31") }], 3);
    expect(zuteilung).toEqual([
      { lotId: "x", topf: "25a", qty: 1, ek: 2 },
      { lotId: null, topf: "19", qty: 2, ek: null },
    ]);
  });

  it("Bestand je Topf", () => {
    expect(bestandJeTopf(lots)).toEqual({ "19": 2, "25a": 2 });
  });
});

describe("Steuerart je Bestellung (Billbee kennt nur eine)", () => {
  it("nur § 25a → Differenzbesteuerung; 19 oder gemischt → Regelbesteuerung", () => {
    expect(steuerartFuer([{ lotId: "a", topf: "25a", qty: 2, ek: 1 }])).toBe(VAT_MODE_DIFF);
    expect(steuerartFuer([{ lotId: "a", topf: "19", qty: 1, ek: 1 }])).toBe(VAT_MODE_REGEL);
    expect(
      steuerartFuer([
        { lotId: "a", topf: "25a", qty: 1, ek: 1 },
        { lotId: "b", topf: "19", qty: 1, ek: 1 },
      ])
    ).toBe(VAT_MODE_REGEL);
    expect(steuerartFuer([])).toBe(VAT_MODE_REGEL);
  });
});
