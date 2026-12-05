import { describe, expect, it } from "vitest";
import { weakestTraffic } from "./PreisBoard";
import type { SortimentRow } from "@/lib/dashboard/viewModel";

const rk = (top: number) => ({ rank: 1, of: 100, top });
function traffic(views: number, tops: { impressions: number; views: number; ctr: number; conv: number }): SortimentRow["traffic"] {
  return { views, ranks: { impressions: rk(tops.impressions), views: rk(tops.views), ctr: rk(tops.ctr), conv: rk(tops.conv) } } as unknown as SortimentRow["traffic"];
}

describe("weakestTraffic (Handy-Ampel)", () => {
  it("schwächster Wert über Top 75 % ist rot und benannt", () => {
    const w = weakestTraffic(traffic(50, { impressions: 10, views: 20, ctr: 40, conv: 90 }));
    expect(w).toMatchObject({ text: "Conv. schwach", tone: "crit", top: 90 });
  });
  it("bis Top 75 % gelb, bis 50 % grün", () => {
    expect(weakestTraffic(traffic(50, { impressions: 10, views: 20, ctr: 60, conv: 30 }))).toMatchObject({ text: "Klickrate mittel", tone: "warn" });
    expect(weakestTraffic(traffic(50, { impressions: 10, views: 20, ctr: 40, conv: 30 }))).toMatchObject({ text: "Traffic gut", tone: "good" });
  });
  it("Conversion zählt erst ab 10 Aufrufen", () => {
    expect(weakestTraffic(traffic(5, { impressions: 10, views: 20, ctr: 40, conv: 99 }))).toMatchObject({ tone: "good", top: 40 });
  });
  it("ohne Traffic keine Ampel", () => {
    expect(weakestTraffic(null)).toBeNull();
  });
});
