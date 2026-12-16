import { describe, expect, it } from "vitest";
import { summiereWochen, wochenListe, wochenPhase, ersteWoche, type WerbeZeile } from "./ladenhueterWerbung";

const z = (articleId: string, weekKey: string, o: Partial<WerbeZeile> = {}): WerbeZeile => ({
  articleId, weekKey, adImpressions: 0, adClicks: 0, adSold: 0, organicSold: 0, organicImpressions: 0, adRevenue: 0, adFees: 0, rate: null, ...o,
});

describe("Ladenhüter-Werbung Wochen", () => {
  it("trennt vorher, Startwoche und Test (Start Dienstag 15.12.2026)", () => {
    expect(wochenPhase("2026-12-07")).toBe("vorher");
    expect(wochenPhase("2026-12-14")).toBe("start");
    expect(wochenPhase("2026-12-21")).toBe("seit");
  });
  it("beginnt acht Wochen vor der Startwoche", () => {
    expect(ersteWoche("2026-12-14")).toBe("2026-10-19");
    expect(wochenListe("2026-10-19", "2026-12-14")).toHaveLength(9);
  });
  it("summiert je Woche, Satz aus Gebühr und Umsatz, sonst Mittel der Sätze", () => {
    const w = summiereWochen(
      [z("a", "2026-12-14", { adImpressions: 100, adClicks: 5, adSold: 1, organicSold: 2, adRevenue: 10, adFees: 1.5, rate: 15 }), z("b", "2026-12-14", { adImpressions: 100, rate: 20 }), z("c", "2026-12-21", { rate: 15 }), z("d", "2026-12-21", { rate: 20 })],
      ["2026-12-14", "2026-12-21", "2026-12-28"],
      new Set(["2026-12-14", "2026-12-21"]),
    );
    expect(w[0]).toMatchObject({ artikel: 2, adImpressions: 200, adClicks: 5, ctr: 0.025, adSold: 1, organicSold: 2, adFees: 1.5, keineDaten: false });
    expect(w[0].satz).toBeCloseTo(15);
    expect(w[1].satz).toBe(17.5);
    expect(w[2]).toMatchObject({ keineDaten: true, satz: null, artikel: 0 });
  });
});
