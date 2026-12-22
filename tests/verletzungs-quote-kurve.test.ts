import { describe, expect, it } from "vitest";

import { getInjuryRiskPercent } from "@/lib/fatigue/fatigue-calibration";

// Die hoehere Kurve (Chris 22.12., docs/regeln/verletzungs-quote.md). Stempel und Schalter: verletzungs-quote-stempel.test.ts.
describe("Verletzungs-Quote — Kurve neu", () => {
  it("bleibt bis 25 bei 0 % und trifft die Anker", () => {
    expect(getInjuryRiskPercent(25, "neu")).toBe(0);
    expect(getInjuryRiskPercent(50, "neu")).toBe(8);
    expect(getInjuryRiskPercent(80, "neu")).toBe(35);
    expect(getInjuryRiskPercent(100, "neu")).toBe(47);
  });

  it("liegt nirgends unter der alten Kurve und steigt monoton", () => {
    let vorher = 0;
    for (let fatigue = 0; fatigue <= 100; fatigue += 1) {
      const neu = getInjuryRiskPercent(fatigue, "neu");
      expect(neu).toBeGreaterThanOrEqual(getInjuryRiskPercent(fatigue, "alt"));
      expect(neu).toBeGreaterThanOrEqual(vorher);
      vorher = neu;
    }
  });

  it("ohne Angabe gilt die alte Kurve", () => {
    expect(getInjuryRiskPercent(50)).toBe(3);
  });
});
