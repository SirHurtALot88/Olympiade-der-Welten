/**
 * Fund N15 (22.12.): die Zeilen unter „Zwei Budgets des Vorstands“ muessen sich zur Summe addieren.
 */
import { describe, expect, it } from "vitest";

import { gehaltAufschluesselung, transferAufschluesselung } from "@/lib/finance/budget-aufschluesselung";
import type { VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";

// Zahlen aus der gemeldeten Aufnahme (Rundgang 4, w-budgets): 45,6 - 5,7 zeigte „verfuegbar 25,9“, 68,9 x 113 % zeigte 70,9.
const stand = {
  anteil: 0.9,
  herleitung: { anfangskasse: 45.6, ruecklageZiel: 5.7, gehaltspuffer: 0, verfuegbar: 25.9, angezapft: 0, tragbaresGehalt: 68.9, festeEinnahmen: 62.6, gehaltsbudgetVorUmschichten: 70.9, gehaltSonder: 0 },
  gehalt: { gehaltReserve: 14, quote: 1.133 },
  umschichten: { aktuell: 0 },
  hebel: null,
} as unknown as VorstandBudgetStand;

describe("Budget-Aufschlüsselung", () => {
  it("die Gehalts-Reserve schliesst die Luecke zwischen Kasse und verfuegbar", () => {
    const t = transferAufschluesselung(stand);
    expect(t.gehaltsReserve).toBe(14);
    expect(45.6 - 5.7 - t.gehaltsReserve).toBeCloseTo(stand.herleitung.verfuegbar, 5);
    expect(t.freigabeWert).toBeCloseTo(23.31, 5);
    expect(t.nullBoden).toBe(0);
  });

  it("ueber 100 % rechnet die Freigabe auf die festen Einnahmen", () => {
    const g = gehaltAufschluesselung(stand, 70.9);
    expect(g.aufFesteEinnahmen).toBe(true);
    expect(g.mindestensTragbar).toBe(false);
    expect(62.6 * stand.gehalt.quote).toBeCloseTo(70.9, 0);
    expect(g.rest).toBe(0);
  });

  it("eine Obergrenze und ein Freigabe-Boden werden als eigene Zahl ausgewiesen", () => {
    expect(gehaltAufschluesselung(stand, 68).rest).toBeCloseTo(-2.9, 5);
    const knapp = { ...stand, anteil: 1.1, herleitung: { ...stand.herleitung, anfangskasse: 20, ruecklageZiel: 25, verfuegbar: 0, angezapft: 5 }, gehalt: { gehaltReserve: 0, quote: 1 } } as unknown as VorstandBudgetStand;
    const t = transferAufschluesselung(knapp);
    expect(t.nullBoden).toBeCloseTo(5, 5);
    expect(t.freigabeWert).toBeCloseTo(5.5, 5);
    expect(t.freigabeBegrenzt).toBe(false);
  });
});
