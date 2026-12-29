import { describe, expect, it } from "vitest";
import { bestandJeTopf, ekVorErstemZugang, planStichtag, steuerartFuer, stichtagTeile, stichtagTopf, teileZu, topfFuerZugang, VAT_MODE_DIFF, VAT_MODE_REGEL } from "./lots";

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
    expect(p.gruende).toEqual({ display: 1, neu: 0, neu_ek: 1, nachkauf: 2, privat: 0, ust: 0, zugang_ek: 0 });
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

describe("Gemischte Lose am Stichtag (Chris 29.12.2026, Cyber Drache)", () => {
  // MAMS-DE005 Cyber Drache: angelegt 15.12. (Display-Ware ohne EK), 3 verkauft am 23.12., 1 übrig; 29.12. 6 Stück zu 0,40 € zugekauft.
  const drache = {
    id: "drache",
    name: "Cyber Drache",
    stock: 7,
    soldEver: 3,
    ek: 0.4,
    angelegt: "2026-12-15",
    zugaenge: [{ qty: 6, ek: 0.4, am: d("2026-12-29") }],
    soldVorZugang: 3,
    soldSeitZugang: 0,
    ekVorZugang: null,
  };

  it("6 zugekaufte Stück § 25a mit EK 0,40 €, das alte Stück ohne EK in 19 %", () => {
    expect(stichtagTeile(drache)).toEqual([
      { topf: "19", grund: "neu", stueck: 1, ek: null },
      { topf: "25a", grund: "zugang_ek", stueck: 6, ek: 0.4, am: d("2026-12-29") },
    ]);
    const p = planStichtag([drache]);
    expect(p.gemischt).toBe(1);
    expect(p.summe["19"]).toEqual({ artikel: 1, stueck: 1, ekWert: 0 });
    expect(p.summe["25a"]).toEqual({ artikel: 1, stueck: 6, ekWert: 2.4 });
    expect(p.gruende.neu).toBe(1);
    expect(p.gruende.zugang_ek).toBe(1);
    expect(p.rows.every((r) => r.gemischt)).toBe(true);
  });

  it("ohne Zugangsdaten bleibt es bei einem Topf wie bisher (alle 7 wegen EK in § 25a)", () => {
    const { zugaenge: _z, ...ohne } = drache;
    expect(stichtagTeile(ohne)).toEqual([{ topf: "25a", grund: "neu_ek", stueck: 7, ek: 0.4 }]);
  });

  it("Verkäufe seit dem Zugang gehen zuerst vom Topf 19 ab, dann vom ältesten Zugang", () => {
    expect(stichtagTeile({ ...drache, stock: 6, soldSeitZugang: 1 })).toEqual([{ topf: "25a", grund: "neu_ek", stueck: 6, ek: 0.4 }]);
    const zwei = { ...drache, stock: 8, zugaenge: [{ qty: 4, ek: 0.4, am: d("2026-12-20") }, { qty: 5, ek: 0.5, am: d("2026-12-28") }], soldSeitZugang: 3, soldVorZugang: 0 };
    // vorher 2 übrig: 2 Verkäufe aus 19, 1 aus dem Zugang vom 20.12.; ohne 19-Rest bleibt es bei einem Los wie bisher
    expect(stichtagTeile(zwei)).toEqual([{ topf: "25a", grund: "neu_ek", stueck: 8, ek: 0.4 }]);
    // mit einem verbliebenen alten Stück bleibt der Artikel gemischt
    expect(stichtagTeile({ ...zwei, stock: 10, soldSeitZugang: 2 })).toEqual([
      { topf: "19", grund: "neu", stueck: 1, ek: null },
      { topf: "25a", grund: "zugang_ek", stueck: 4, ek: 0.4, am: d("2026-12-20") },
      { topf: "25a", grund: "zugang_ek", stueck: 5, ek: 0.5, am: d("2026-12-28") },
    ]);
  });

  it("Vormerkungen von Hand und ein schon vorher eingetragener EK gehen vor: dann ein Topf", () => {
    expect(stichtagTeile({ ...drache, privat: true })).toEqual([{ topf: "25a", grund: "privat", stueck: 7, ek: 0.4 }]);
    expect(stichtagTeile({ ...drache, ust: true })).toEqual([{ topf: "19", grund: "ust", stueck: 7, ek: 0.4 }]);
    // alter Bestand hatte schon einen EK (privat gekauft): alles § 25a wie bisher
    expect(stichtagTeile({ ...drache, ekVorZugang: 0.3 })).toEqual([{ topf: "25a", grund: "neu_ek", stueck: 7, ek: 0.4 }]);
    // alter Artikel, schon vor dem Zugang verkauft (Nachkauf von privat): alles § 25a wie bisher
    expect(stichtagTeile({ ...drache, angelegt: "2025-01-10" })).toEqual([{ topf: "25a", grund: "nachkauf", stueck: 7, ek: 0.4 }]);
  });

  it("nie verkaufter Altbestand ohne EK plus Zugang: alter Rest 19 % (Display), Zugang § 25a", () => {
    expect(stichtagTeile({ id: "x", name: "X", stock: 3, soldEver: 0, ek: 1.2, angelegt: "2025-06-01", zugaenge: [{ qty: 2, ek: 1.2, am: d("2026-12-01") }], soldVorZugang: 0, soldSeitZugang: 0, ekVorZugang: null })).toEqual([
      { topf: "19", grund: "display", stueck: 1, ek: null },
      { topf: "25a", grund: "zugang_ek", stueck: 2, ek: 1.2, am: d("2026-12-01") },
    ]);
  });

  it("EK vor dem ersten Zugang aus EK-Änderungen und Belegen", () => {
    const z = d("2026-12-29");
    expect(ekVorErstemZugang(z, [], [])).toEqual({ ek: null, ohneBeleg: true });
    // Verkauf am 23.12. ohne EK: damals kein EK
    expect(ekVorErstemZugang(z, [], [{ at: d("2026-12-23"), ek: null }])).toEqual({ ek: null, ohneBeleg: false });
    expect(ekVorErstemZugang(z, [], [{ at: d("2026-12-23"), ek: 0.3 }])).toEqual({ ek: 0.3, ohneBeleg: false });
    // EK-Änderung kurz vor dem Zugang (erst EK, dann Menge): der EK davor zählt
    expect(ekVorErstemZugang(z, [{ at: new Date(z.getTime() - 3_600_000), before: 0.25, after: 0.4 }], [])).toEqual({ ek: 0.25, ohneBeleg: false });
    // ältere EK-Änderung: EK war schon eingetragen
    expect(ekVorErstemZugang(z, [{ at: d("2026-12-01"), before: 0.2, after: 0.3 }], [])).toEqual({ ek: 0.3, ohneBeleg: false });
  });

  it("nach dem Festschreiben: Verkauf zuerst aus 19, Billbee-Steuerart erst Regel, dann Differenz", () => {
    const lots = [
      { id: "l19", topf: "19", rest: 1, ekBrutto: null, am: d("2026-12-31") },
      { id: "l25", topf: "25a", rest: 6, ekBrutto: 0.4, am: d("2026-12-29") },
    ];
    const erst = teileZu(lots, 1);
    expect(erst.zuteilung).toEqual([{ lotId: "l19", topf: "19", qty: 1, ek: null }]);
    expect(steuerartFuer(erst.zuteilung)).toBe(VAT_MODE_REGEL);
    const danach = teileZu(lots.map((l) => ({ ...l, rest: erst.rest.get(l.id) ?? 0 })), 2);
    expect(danach.zuteilung).toEqual([{ lotId: "l25", topf: "25a", qty: 2, ek: 0.4 }]);
    expect(steuerartFuer(danach.zuteilung)).toBe(VAT_MODE_DIFF);
    // zwei Stück in einer Bestellung, eins davon aus 19: Regelbesteuerung (Billbee kennt eine Steuerart je Bestellung)
    expect(steuerartFuer(teileZu(lots, 2).zuteilung)).toBe(VAT_MODE_REGEL);
  });
});
