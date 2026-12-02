import { describe, expect, it } from "vitest";
import type { TrafficInfo } from "./assess";
import { attachTrafficRanks } from "./percentile";

const info = (impressions: number, views: number, sold: number): TrafficInfo => ({
  impressions, views, sold, at: "2026-11-29", kind: "laeuft", action: false, text: "",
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
