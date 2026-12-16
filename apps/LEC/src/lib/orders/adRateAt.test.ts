import { describe, expect, it } from "vitest";
import { adLabel, itemAdRate, type AdHistory } from "./adRateAt";

const T = (s: string) => new Date(s);
const week = { start: T("2026-12-14T00:00:00Z").getTime(), end: T("2026-12-21T00:00:00Z").getTime() };
const h: AdHistory = {
  rates: new Map([["a1", [{ since: T("2026-12-01T00:00:00Z").getTime(), rate: 9 }, { since: T("2026-12-15T00:00:00Z").getTime(), rate: 12 }]]]),
  weeks: [{ ...week, share: new Map([["a1", 0.75]]) }],
};

describe("itemAdRate", () => {
  it("nimmt den Satz, der zum Verkaufszeitpunkt galt", () => {
    expect(itemAdRate(h, "a1", T("2026-12-10T10:00:00Z")).percent).toBe(9);
    expect(itemAdRate(h, "a1", T("2026-12-16T10:00:00Z")).percent).toBe(12);
  });
  it("kennt keinen Satz vor dem ersten Eintrag", () => {
    expect(itemAdRate(h, "a1", T("2026-11-01T00:00:00Z")).rate).toBeNull();
    expect(itemAdRate(h, "x", T("2026-12-16T10:00:00Z")).rate).toBeNull();
  });
  it("gewichtet mit dem gemessenen Anzeigenanteil der Woche, sonst mit 92 %", () => {
    const m = itemAdRate(h, "a1", T("2026-12-16T10:00:00Z"));
    expect(m.rate).toBeCloseTo(0.12 * 0.75);
    expect(m.shareMeasured).toBe(true);
    const d = itemAdRate(h, "a1", T("2026-12-10T10:00:00Z"));
    expect(d.rate).toBeCloseTo(0.09 * 0.92);
    expect(d.shareMeasured).toBe(false);
  });
});

describe("adLabel", () => {
  it("zeigt den Satz, wenn alle Positionen einen haben", () => {
    expect(adLabel([itemAdRate(h, "a1", T("2026-12-16T10:00:00Z"))], 0.092).label).toBe("Anzeigen (Satz 12 %)");
  });
  it("kennzeichnet sonst die Schaetzung", () => {
    expect(adLabel([itemAdRate(h, "a1", T("2026-12-16T10:00:00Z")), itemAdRate(h, "x", T("2026-12-16T10:00:00Z"))], 0.092).label).toBe("Anzeigen (geschätzt, Ø 9,2 %)");
  });
});
