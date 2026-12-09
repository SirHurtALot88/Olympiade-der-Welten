import { describe, expect, it } from "vitest";
import { mwVerlauf, type HistRow } from "./history";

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
    // Marktwert = Mittel aus Trend, Ø 1, Ø 7, Ø 30 (10) und zweimal „ab“: (13 + 13 + 13 + 10 + 13 + 13) ÷ 6 = 12,5; Trend 13 gegen Ø 30 10 = +30 % → gemeldet
    expect(v[1].aenderungen[0]).toMatchObject({ articleId: "a", vorher: 10, nachher: 12.5, gemeldet: true });
  });
  it("Tage vor dem Fenster fallen weg, kleine Änderungen unter 10 % auch", () => {
    const rows = [row("a", "2026-11-20T02:00:00Z", 10), row("a", "2026-11-21T02:00:00Z", 20), row("a", "2026-12-07T02:00:00Z", 21)];
    expect(mwVerlauf(rows, arts, "2026-12-01")).toEqual([]);
  });
});
