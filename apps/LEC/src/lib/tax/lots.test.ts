import { describe, expect, it } from "vitest";
import { bestandJeTopf, planStichtag, steuerartFuer, stichtagTopf, teileZu, topfFuerZugang, VAT_MODE_DIFF, VAT_MODE_REGEL } from "./lots";

const d = (s: string) => new Date(`${s}T12:00:00Z`);

describe("Töpfe: Regeln von Chris (08.12.2026)", () => {
  it("Stichtag (Regel 12.12.): alles § 25a, außer nie verkauft oder ab 12.12. neu eingestellt (Display 19 %); Edition egal", () => {
    expect(stichtagTopf(0)).toEqual({ topf: "19", grund: "display" });
    expect(stichtagTopf(3)).toEqual({ topf: "25a", grund: "nachkauf" });
    expect(stichtagTopf(250, false, "2024-03-01")).toEqual({ topf: "25a", grund: "nachkauf" });
    // ab heute neu eingestellt: Display-Ware, auch wenn bis zum Stichtag schon etwas verkauft ist
    expect(stichtagTopf(2, false, "2026-12-12")).toEqual({ topf: "19", grund: "neu" });
    expect(stichtagTopf(2, false, "2026-12-11")).toEqual({ topf: "25a", grund: "nachkauf" });
    // EK eingetragen = privat gekauft, auch nie verkaufter Altbestand (Chris 27.12.)
    expect(stichtagTopf(0, false, null, 2.5)).toEqual({ topf: "25a", grund: "neu_ek" });
    expect(stichtagTopf(0, false, null, 2.5, true)).toEqual({ topf: "19", grund: "ust" });
    // vorgemerkt „von privat gekauft“ geht vor
    expect(stichtagTopf(0, true, "2026-12-20")).toEqual({ topf: "25a", grund: "privat" });
  });

  it("Zugang ab 01.01.: neuer Artikel 19, Nachkauf § 25a, Nachkauf mit ausdrücklich 19 % = 19", () => {
    expect(topfFuerZugang({ neuerArtikel: true })).toEqual({ topf: "19", herkunft: "neu" });
    expect(topfFuerZugang({ neuerArtikel: true, ausdruecklich19: false })).toEqual({ topf: "19", herkunft: "neu" });
    expect(topfFuerZugang({ neuerArtikel: false })).toEqual({ topf: "25a", herkunft: "nachkauf" });
    expect(topfFuerZugang({ neuerArtikel: false, ausdruecklich19: true })).toEqual({ topf: "19", herkunft: "nachkauf_19" });
  });

  it("Stichtag-Plan: nur Artikel mit Bestand, Summen je Topf", () => {
    const p = planStichtag([
      { id: "a", name: "A", stock: 3, soldEver: 0, ek: null },
      { id: "d", name: "D", stock: 2, soldEver: 0, ek: 1.5 },
      { id: "b", name: "B", stock: 2, soldEver: 7, ek: 0.4 },
      { id: "c", name: "C", stock: 0, soldEver: 0, ek: 9 },
      { id: "e", name: "E", stock: 1, soldEver: 1, ek: null },
    ]);
    expect(p.rows.map((r) => [r.id, r.topf])).toEqual([
      ["a", "19"],
      ["d", "25a"],
      ["b", "25a"],
      ["e", "25a"],
    ]);
    expect(p.summe).toEqual({ "19": { artikel: 1, stueck: 3, ekWert: 0 }, "25a": { artikel: 3, stueck: 5, ekWert: 3.8 } });
    expect(p.gruende).toEqual({ display: 1, neu: 0, neu_ek: 1, nachkauf: 2, privat: 0, ust: 0 });
    // ältere Edition zählt nicht mehr als Ausnahme (Chris 12.12.)
    const q = planStichtag([{ id: "s", name: "S", stock: 1, soldEver: 2, ek: 0, setDatum: "2010-01-01" }]);
    expect(q.rows[0]).toMatchObject({ topf: "25a", grund: "nachkauf" });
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

describe("Vormerkung „von privat gekauft“ (Chris 09.12.2026)", () => {
  it("Stichtag: auch ohne Verkauf Topf § 25a", () => {
    expect(stichtagTopf(0, true)).toEqual({ topf: "25a", grund: "privat" });
    expect(stichtagTopf(0)).toEqual({ topf: "19", grund: "display" });
    const plan = planStichtag([{ id: "a", name: "A", stock: 3, soldEver: 0, ek: 5, privat: true }]);
    expect(plan.summe["25a"]).toMatchObject({ artikel: 1, stueck: 3 });
    expect(plan.gruende.privat).toBe(1);
  });
  it("Zugang: neuer Artikel, privat gekauft → § 25a (Herkunft „hand“)", () => {
    expect(topfFuerZugang({ neuerArtikel: true, privat: true })).toEqual({ topf: "25a", herkunft: "hand" });
    expect(topfFuerZugang({ neuerArtikel: true })).toEqual({ topf: "19", herkunft: "neu" });
  });
});

describe("EK-Regel und Haken von Hand (Chris 13.12.2026)", () => {
  it("Stichtag: ab 12.12. neu eingestellt mit EK = privat gekauft (§ 25a), ohne EK Display (19 %)", () => {
    expect(stichtagTopf(0, false, "2026-12-13", 4.5)).toEqual({ topf: "25a", grund: "neu_ek" });
    expect(stichtagTopf(0, false, "2026-12-13", null)).toEqual({ topf: "19", grund: "neu" });
    expect(stichtagTopf(0, false, "2026-12-13", 0)).toEqual({ topf: "19", grund: "neu" });
    // Altbestand nie verkauft mit EK = privat gekauft (Chris 27.12.); ohne EK Display
    expect(stichtagTopf(0, false, "2025-05-01", 3)).toEqual({ topf: "25a", grund: "neu_ek" });
    expect(stichtagTopf(0, false, "2025-05-01", null)).toEqual({ topf: "19", grund: "display" });
    // schon verkauft bleibt § 25a
    expect(stichtagTopf(5, false, "2025-05-01", 4.65)).toEqual({ topf: "25a", grund: "nachkauf" });
  });
  it("von Hand mit USt-Rechnung geht allem vor", () => {
    expect(stichtagTopf(5, false, "2025-05-01", 4.65, true)).toEqual({ topf: "19", grund: "ust" });
    expect(stichtagTopf(0, true, "2026-12-13", 4.5, true)).toEqual({ topf: "19", grund: "ust" });
  });
  it("Plan zählt die neuen Gründe", () => {
    const p = planStichtag([
      { id: "r", name: "Riss", stock: 3, soldEver: 0, ek: 2, angelegt: "2026-12-12" },
      { id: "d", name: "Display", stock: 1, soldEver: 0, ek: null, angelegt: "2026-12-20" },
      { id: "u", name: "Rechnung", stock: 1, soldEver: 4, ek: 1, ust: true },
    ]);
    expect(p.gruende).toMatchObject({ neu_ek: 1, neu: 1, ust: 1 });
    expect(p.summe["25a"]).toMatchObject({ artikel: 1, stueck: 3 });
  });
  it("Zugang ab 01.01.: neuer Artikel mit EK § 25a (Vorschlag), ohne EK 19, von Hand 19 geht vor", () => {
    expect(topfFuerZugang({ neuerArtikel: true, ek: 3 })).toEqual({ topf: "25a", herkunft: "neu_ek" });
    expect(topfFuerZugang({ neuerArtikel: true, ek: 0 })).toEqual({ topf: "19", herkunft: "neu" });
    expect(topfFuerZugang({ neuerArtikel: true, ek: 3, ausdruecklich19: true })).toEqual({ topf: "19", herkunft: "neu" });
    expect(topfFuerZugang({ neuerArtikel: false, ek: 3 })).toEqual({ topf: "25a", herkunft: "nachkauf" });
  });
});
