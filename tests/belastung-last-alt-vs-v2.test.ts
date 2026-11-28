import { describe, expect, it } from "vitest";

import { baueSlotBelastungsVorschau } from "@/lib/lineups/einsatzliste-belastung";

/**
 * „Last immer 12,0“ (Chris 28.11.): unter der alten Regel (Spielstand ohne v2-Stempel, bis zum Saisonwechsel) ist die Last
 * 16 x Trait x Einsatz und fuer JEDEN Platz gleich (Schonen = 12,0). Erst v2 staffelt nach Platz-Stufe und Resistenz.
 */
const BASIS = { traitMultiplikator: 1, einsatzMultiplikator: { conserve: 0.75, normal: 1, push: 1.4 }, aktiveErholung: 0, altGrundlast: 16 } as never;
const stats = (v: number) => ({ stamina: v }) as never;
const rolle = (stufe: "low" | "medium" | "high") => ({ fatigueProfile: stufe, strainAttribute: "stamina" });
const vorschau = (regel: "alt" | "v2", stufe: "low" | "medium" | "high", res: number) =>
  baueSlotBelastungsVorschau({ regel, role: rolle(stufe), attributeStats: stats(res), basis: BASIS, intensitaet: "conserve", aktuelleFatigue: 20 })!;

describe("Last je Platz: alte Regel flach, v2 gestaffelt", () => {
  it("alt: Schonen ergibt 12,0 fuer jeden Platz und jede Resistenz", () => {
    for (const stufe of ["low", "medium", "high"] as const) for (const res of [30, 60, 90]) expect(vorschau("alt", stufe, res).last).toBe(12);
  });
  it("v2: Platz-Stufe und Resistenz veraendern die Last", () => {
    const werte = new Set([vorschau("v2", "low", 80).last, vorschau("v2", "high", 40).last, vorschau("v2", "medium", 60).last]);
    expect(werte.size).toBe(3);
    expect(vorschau("v2", "high", 40).last).toBeGreaterThan(vorschau("v2", "low", 80).last);
  });
});
