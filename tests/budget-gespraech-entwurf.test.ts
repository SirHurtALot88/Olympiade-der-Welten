import { describe, expect, it } from "vitest";

import { liesBudgetEntwurf, merkeBudgetEntwurf, vergissBudgetEntwurf } from "@/lib/finance/budget-gespraech-entwurf";
import type { BudgetWahl } from "@/lib/finance/vorstand-budget-gespraech";

const ablage = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const ort = { saveId: "s1", seasonId: "season-1", teamId: "M-M" };
const start = { umschichtung: 0, zusagen: [] } as unknown as BudgetWahl;

describe("Budget-Gespräch über das Neuladen", () => {
  it("hält Schritt und Wahl je Spielstand und Team", () => {
    const speicher = ablage();
    merkeBudgetEntwurf(ort, { schritt: 3, wahl: { ...start, umschichtung: 2 } }, speicher);
    expect(liesBudgetEntwurf(ort, start, speicher)).toMatchObject({ schritt: 3, wahl: { umschichtung: 2 } });
    expect(liesBudgetEntwurf({ ...ort, teamId: "H-T" }, start, speicher)).toBeNull();
    expect(liesBudgetEntwurf({ ...ort, saveId: "s2" }, start, speicher)).toBeNull();
    vergissBudgetEntwurf(ort, speicher);
    expect(liesBudgetEntwurf(ort, start, speicher)).toBeNull();
  });

  it("verwirft Unsinn in der Ablage", () => {
    const speicher = ablage();
    speicher.setItem("oly-budget-entwurf:s1|season-1|M-M", "{kaputt");
    expect(liesBudgetEntwurf(ort, start, speicher)).toBeNull();
  });
});
