import { describe, expect, it } from "vitest";
import { istPruefen, mwKurven, mwSammlung, mwVerlauf, type HistRow } from "./history";

const row = (articleId: string, at: string, p: number, avg30 = p): HistRow => ({ articleId, at: new Date(at), priceFrom: p, priceTrend: p, priceAvg1: p, priceAvg7: p, priceAvg30: avg30 });

describe("Marktwert-Verlauf je Tag", () => {
  const arts = [
    { id: "a", name: "Karte A", packQty: 1, stock: 2 },
    { id: "b", name: "Karte B (3er)", packQty: 3, stock: 1 },
    { id: "c", name: "Billig", packQty: 1, stock: 5 },
  ];
  it("vergleicht je Stand mit dem vorigen, gruppiert nach Berliner Tag, stärkste Änderung zuerst", () => {
    const rows = [
      row("a", "2026-12-06T02:00:00Z", 10),
      row("a", "2026-12-07T02:00:00Z", 13, 10),
      row("a", "2026-12-08T02:00:00Z", 13.2),
      row("b", "2026-12-07T02:00:00Z", 2),
      row("b", "2026-12-08T02:00:00Z", 1.5),
      // billig: 10 ct auf 20 ct sind +100 %, aber unter 0,30 € → nicht gezeigt
      row("c", "2026-12-07T02:00:00Z", 0.1),
      row("c", "2026-12-08T02:00:00Z", 0.2),
      // ohne Bestand/unbekannt: nicht dabei
      row("x", "2026-12-07T02:00:00Z", 1),
      row("x", "2026-12-08T02:00:00Z", 9),
    ];
    const v = mwVerlauf(rows, arts, "2026-12-01");
    expect(v.map((t) => t.day)).toEqual(["2026-12-08", "2026-12-07"]);
    expect(v[0].aenderungen.map((x) => [x.articleId, x.vorher, x.nachher, Math.round(x.pct * 100)])).toEqual([["b", 6, 4.5, -25]]);
    expect(v[0]).toMatchObject({ hoch: 0, runter: 1 });
    // Marktwert = Mittel aus Trend, Ø 1, Ø 7, Ø 30 (10), „ab“ zählt nicht: (13 + 13 + 13 + 10) ÷ 4 = 12,25; Trend 13 gegen Ø 30 10 = +30 % → gemeldet
    expect(v[1].aenderungen[0]).toMatchObject({ articleId: "a", vorher: 10, nachher: 12.25, gemeldet: true });
  });
  it("Tage vor dem Fenster fallen weg, kleine Änderungen unter 10 % auch", () => {
    const rows = [row("a", "2026-11-20T02:00:00Z", 10), row("a", "2026-11-21T02:00:00Z", 20), row("a", "2026-12-07T02:00:00Z", 21)];
    expect(mwVerlauf(rows, arts, "2026-12-01")).toEqual([]);
  });
});

describe("Marktwert-Verlauf: Felder der Zeile und Prüf-Kennzeichen", () => {
  const arts = [
    { id: "a", name: "Karte A", packQty: 1, stock: 2 },
    { id: "r", name: "Leerer Renner", packQty: 1, stock: 0 },
    { id: "b", name: "Karte B", packQty: 1, stock: 1 },
  ];
  it("Schwellen: 10 % und 0,30 € (beide nötig), Differenz in € und Trend gegen Ø 30", () => {
    const rows = [
      row("a", "2026-12-07T02:00:00Z", 10), row("a", "2026-12-08T02:00:00Z", 10.9), // +9 %: unter 10 %
      row("b", "2026-12-07T02:00:00Z", 10), row("b", "2026-12-08T02:00:00Z", 12, 10), // +16,7 % (Trend 12 gegen Ø 30 10), 1,67 €: drin
      row("r", "2026-12-07T02:00:00Z", 2), row("r", "2026-12-08T02:00:00Z", 2.25), // +12,5 %, aber 0,25 €: unter 0,30 €
    ];
    const v = mwVerlauf(rows, arts, "2026-12-01");
    expect(v.flatMap((t) => t.aenderungen.map((x) => x.articleId))).toEqual(["b"]);
    const x = v[0].aenderungen[0];
    expect(x.diffEur).toBeCloseTo(x.nachher - x.vorher, 2);
    expect(x.diffEur).toBeGreaterThan(0.3);
    expect(x.trend).toBeCloseTo(0.2, 5); // Trend 12 gegen Ø 30 10
    expect(x.pruefen).toBe(false);
  });
  it("leere Renner (Bestand 0) kommen mit, ab 80 % gilt „erst prüfen“", () => {
    const rows = [row("r", "2026-12-07T02:00:00Z", 0.5), row("r", "2026-12-08T02:00:00Z", 12)];
    const [t] = mwVerlauf(rows, arts, "2026-12-01");
    expect(t.aenderungen[0]).toMatchObject({ articleId: "r", stock: 0, pruefen: true });
  });
  it("Prüf-Grenze bei genau 80 %", () => {
    expect(istPruefen(0.79)).toBe(false);
    expect(istPruefen(0.8)).toBe(true);
    expect(istPruefen(-0.8)).toBe(true);
    expect(istPruefen(-0.5)).toBe(false);
  });
  it("Kurve: ein Wert je Berliner Tag (letzter Stand), nur für gewünschte Artikel", () => {
    const rows = [row("a", "2026-12-07T02:00:00Z", 10), row("a", "2026-12-07T09:00:00Z", 11), row("a", "2026-12-08T02:00:00Z", 12), row("r", "2026-12-08T02:00:00Z", 3)];
    const k = mwKurven(rows, arts, "2026-12-01", new Set(["a"]));
    expect([...k.keys()]).toEqual(["a"]);
    expect(k.get("a")).toHaveLength(2);
    expect(k.get("a")![0]).toBeLessThan(k.get("a")![1]);
  });
});

describe("Marktwert-Verlauf mit EK (derselbe MW wie im Drawer, Chris 09.12.)", () => {
  it("letzter EK und Ø EK (doppelt) gehen in alt und neu ein", () => {
    const rows = [row("a", "2026-12-08T06:00:00Z", 10), row("a", "2026-12-09T06:00:00Z", 14)];
    // ohne EK: 10 → 14; mit Ø EK 20 doppelt: (4×10 + 2×20)/6 = 13,33 → (4×14 + 2×20)/6 = 16
    const ohne = mwVerlauf(rows, [{ id: "a", name: "A", packQty: 1, stock: 1 }], "2026-12-01");
    const mit = mwVerlauf(rows, [{ id: "a", name: "A", packQty: 1, stock: 1, ek: 19, avgEk: 20 }], "2026-12-01");
    expect(ohne[0].aenderungen[0]).toMatchObject({ vorher: 10, nachher: 14 });
    expect(mit[0].aenderungen[0]).toMatchObject({ vorher: 13.33, nachher: 16, diffEur: 2.67 });
  });
});

describe("Gesammelte Liste über 14 Tage (Chris 09.12.: je Karte eine Zeile, abhaken = gecheckt)", () => {
  const arts = [{ id: "a", name: "A", packQty: 1, stock: 1 }, { id: "b", name: "B", packQty: 1, stock: 1 }];
  const rows = [
    row("a", "2026-11-20T06:00:00Z", 10), // vor dem Fenster: MW alt
    row("a", "2026-12-02T06:00:00Z", 11),
    row("a", "2026-12-05T06:00:00Z", 13),
    row("a", "2026-12-08T06:00:00Z", 14),
    row("b", "2026-12-03T06:00:00Z", 10), // erst im Fenster: erster Stand ist MW alt
    row("b", "2026-12-04T06:00:00Z", 10.5),
    row("b", "2026-12-08T06:00:00Z", 10.6), // nur +6 %: nicht gezeigt
  ];
  it("eine Zeile je Karte, alt = Stand vor dem Fenster, neu = jüngster Stand", () => {
    const s = mwSammlung(rows, arts, "2026-11-26");
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ articleId: "a", vorher: 10, nachher: 14, diffEur: 4, vorherTag: "2026-11-20", nachherTag: "2026-12-08" });
  });
  it("abgehakt: Basis ist der Stand am Tag des Abhakens; kleine Bewegung danach bleibt weg, große kommt wieder", () => {
    expect(mwSammlung(rows, arts, "2026-11-26", new Map([["a", "2026-12-05"]]))).toHaveLength(0); // 13 → 14 = +7,7 %
    const wieder = mwSammlung([...rows, row("a", "2026-12-09T06:00:00Z", 15)], arts, "2026-11-26", new Map([["a", "2026-12-05"]]));
    expect(wieder[0]).toMatchObject({ articleId: "a", vorher: 13, nachher: 15, vorherTag: "2026-12-05" });
  });
  it("abgehakt nach dem jüngsten Stand: nichts", () => {
    expect(mwSammlung(rows, arts, "2026-11-26", new Map([["a", "2026-12-08"]]))).toHaveLength(0);
  });
});
