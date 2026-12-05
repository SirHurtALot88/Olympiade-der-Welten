import { describe, expect, it } from "vitest";
import { LIVE_COST_SETTINGS } from "../pricing/costSettings";
import { fixedCostForDay, fixedCostForRange } from "./fixkosten";

describe("Fixkosten je Tag", () => {
  const s = LIVE_COST_SETTINGS;

  it("2027 ist je Tag billiger als 2026 (Abos netto)", () => {
    expect(fixedCostForDay("2027-01-01", s)).toBeLessThan(fixedCostForDay("2026-12-31", s));
  });

  it("Bereich ueber den Jahreswechsel ist die Summe der Einzeltage", () => {
    const r = fixedCostForRange("2026-12-31", "2027-01-01", s);
    expect(r).toBeCloseTo(fixedCostForDay("2026-12-31", s) + fixedCostForDay("2027-01-01", s), 8);
  });
});
