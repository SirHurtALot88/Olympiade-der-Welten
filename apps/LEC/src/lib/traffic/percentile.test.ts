import { describe, expect, it } from "vitest";
import type { TrafficInfo } from "./assess";
import { attachTrafficRanks, starsFromRanks } from "./percentile";

const info = (impressions: number, views: number, sold: number): TrafficInfo => ({
  impressions, views, sold, at: "2026-11-29", from: null, days: 90, kind: "laeuft", action: false, text: "",
  ctr: impressions > 0 ? Math.round((views / impressions) * 10000) / 100 : null,
  conv: views > 0 ? Math.round((sold / views) * 1000) / 10 : null,
});
const row = (t: TrafficInfo | null, active = true) => ({ active, traffic: t });

describe("attachTrafficRanks", () => {
  it("der beste von zehn ist Top 10 %, der schwächste Top 100 %", () => {
    const rows = Array.from({ length: 10 }, (_, i) => row(info((i + 1) * 100, 10, 0)));
    attachTrafficRanks(rows);
    expect(rows[9].traffic!.ranks!.impressions).toMatchObject({ rank: 1, of: 10, top: 10 });
    expect(rows[0].traffic!.ranks!.impressions).toMatchObject({ rank: 10, of: 10, top: 100 });
  });

  it("viele Nullen schieben niemanden nach oben (Mitte der Gruppe)", () => {
    const rows = [...Array.from({ length: 8 }, () => row(info(100, 0, 0))), row(info(900, 50, 5)), row(info(500, 20, 1))];
    attachTrafficRanks(rows);
    // 8 Artikel mit 0 Aufrufen teilen die Plätze 3 bis 10, Mitte = 6,5
    expect(rows[0].traffic!.ranks!.views!.rank).toBeGreaterThanOrEqual(6);
    expect(rows[8].traffic!.ranks!.views!.rank).toBe(1);
  });

  it("Conversion zählt nur ab 10 Aufrufen, darunter keine Einordnung", () => {
    const rows = [row(info(1000, 9, 1)), row(info(1000, 12, 1)), row(info(1000, 40, 4)), row(info(1000, 30, 0))];
    attachTrafficRanks(rows);
    expect(rows[0].traffic!.ranks!.conv).toBeNull();
    expect(rows[2].traffic!.ranks!.conv!.of).toBe(3);
    expect(rows[2].traffic!.ranks!.conv!.rank).toBe(1);
  });

  it("Zeilen ohne Traffic oder ausgelaufene Artikel werden nicht verglichen", () => {
    const rows = [row(info(100, 10, 1)), row(info(200, 20, 2)), row(null), row(info(9999, 999, 99), false)];
    attachTrafficRanks(rows);
    expect(rows[0].traffic!.ranks!.impressions!.of).toBe(2);
    expect(rows[3].traffic!.ranks).toBeUndefined();
  });

  it("mit weniger als zwei Vergleichsartikeln gibt es keine Einordnung", () => {
    const rows = [row(info(100, 10, 1))];
    attachTrafficRanks(rows);
    expect(rows[0].traffic!.ranks).toBeUndefined();
  });
});

describe("starsFromRanks", () => {
  const pos = (top: number) => ({ rank: top, of: 100, top });
  it("Klickrate 40 %, Conversion 60 %: Top 5 % und Top 10 % ergeben fünf Sterne", () => {
    expect(starsFromRanks({ ctr: pos(5), conv: pos(10) })).toEqual({ value: 5, score: 92 });
  });
  it("die Stufen: ab 80, 60, 40, 20 Punkten", () => {
    expect(starsFromRanks({ ctr: pos(20), conv: pos(20) })?.value).toBe(5);
    expect(starsFromRanks({ ctr: pos(40), conv: pos(40) })?.value).toBe(4);
    expect(starsFromRanks({ ctr: pos(60), conv: pos(60) })?.value).toBe(3);
    expect(starsFromRanks({ ctr: pos(80), conv: pos(80) })?.value).toBe(2);
    expect(starsFromRanks({ ctr: pos(95), conv: pos(99) })?.value).toBe(1);
  });
  it("gute Conversion wiegt mehr als gute Klickrate", () => {
    const a = starsFromRanks({ ctr: pos(90), conv: pos(10) }) as { score: number };
    const b = starsFromRanks({ ctr: pos(10), conv: pos(90) }) as { score: number };
    expect(a.score).toBeGreaterThan(b.score);
  });
  it("ohne Klickrate oder Conversion keine Sterne", () => {
    expect(starsFromRanks({ ctr: pos(5), conv: null })).toBeNull();
    expect(starsFromRanks({ ctr: null, conv: pos(5) })).toBeNull();
    expect(starsFromRanks(undefined)).toBeNull();
  });
});

describe("attachTrafficRanks: nur aktive Angebote im Vergleich", () => {
  const t = (views: number, impressions: number) => ({ views, impressions, sold: 0, at: "2026-12-02", kind: "laeuft", action: false, text: "", ctr: Math.round((views / impressions) * 10000) / 100, conv: 0 }) as unknown as TrafficInfo;
  it("beendete und ausgeblendete Artikel zählen nicht und bekommen keine Einordnung", () => {
    const rows = [
      { active: true, traffic: t(50, 1000) },
      { active: true, traffic: t(20, 1000) },
      { active: true, traffic: t(900, 1000), ebayEndedAt: "2026-11-30" },
      { active: true, traffic: t(900, 1000), hidden: true },
    ] as { active: boolean; hidden?: boolean; ebayEndedAt?: string | null; traffic?: TrafficInfo }[];
    attachTrafficRanks(rows);
    expect(rows[0].traffic?.ranks?.views).toMatchObject({ rank: 1, of: 2, top: 50 });
    expect(rows[1].traffic?.ranks?.views).toMatchObject({ rank: 2, of: 2 });
    expect(rows[2].traffic?.ranks).toBeUndefined();
    expect(rows[3].traffic?.ranks).toBeUndefined();
  });

  it("Rang und Sterne nutzen die organische Klickrate, wenn der Bericht sie kennt (T6)", () => {
    // Zeile 0: viele Anzeigen-Impressions, gemischte Klickrate niedrig, organisch aber die beste; Zeile 1 umgekehrt
    const a = { ...info(10000, 20, 1), orgCtr: 2 };
    const b = { ...info(100, 20, 1), orgCtr: 0.1 };
    const rows = [row(a), row(b)];
    attachTrafficRanks(rows);
    expect(rows[0].traffic!.ranks!.ctr!.rank).toBe(1);
    expect(rows[1].traffic!.ranks!.ctr!.rank).toBe(2);
    // die Zelle zeigt weiter den Gesamtwert
    expect(rows[0].traffic!.ctr).toBe(0.2);
  });
  it("ohne organische Zahlen gilt die Gesamtklickrate", () => {
    const rows = [row(info(1000, 50, 1)), row(info(1000, 10, 1))];
    attachTrafficRanks(rows);
    expect(rows[0].traffic!.ranks!.ctr!.rank).toBe(1);
  });
  it("nur Zeilen aus dem jüngsten Bericht werden verglichen, ältere gelten als nicht im aktuellen Bericht (T7)", () => {
    const old = { ...info(5000, 400, 40), at: "2026-11-02" };
    const rows = [row(info(100, 10, 1)), row(info(200, 20, 2)), row(old)];
    attachTrafficRanks(rows);
    expect(rows[0].traffic!.ranks!.impressions!.of).toBe(2);
    expect(rows[2].traffic!.stale).toBe(true);
    expect(rows[2].traffic!.ranks).toBeUndefined();
    expect(rows[2].traffic!.stars).toBeUndefined();
  });
  it("ein bei eBay beendeter Artikel (ebayActive false) zählt nicht im Vergleich", () => {
    const rows = [row(info(100, 10, 1)), row(info(200, 20, 2)), { ...row(info(900, 90, 9)), ebayActive: false }];
    attachTrafficRanks(rows);
    expect(rows[0].traffic!.ranks!.impressions!.of).toBe(2);
    expect(rows[2].traffic!.ranks).toBeUndefined();
  });
});

