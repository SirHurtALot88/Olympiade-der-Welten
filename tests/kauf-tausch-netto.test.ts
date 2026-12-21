import { describe, expect, it } from "vitest";
import { pruefeKaufGegenRahmen } from "@/lib/finance/vorstand-budgetfreigabe";

// Ein Team ueber seinem Gehaltsrahmen: ausgegeben 130 bei festen Einnahmen 100, freier Gehaltsrahmen 0 (nach dem Verkauf des Abgangs 3: 3).
function rahmen(gehaltFrei: number, ausgegeben: number) {
  return {
    gedeckelt: true,
    pflichtKader: 11,
    abloeseFrei: 100,
    gehaltFrei,
    stand: { gehalt: { ausgegeben, haltbarFeste: 100, frei: gehaltFrei, gesamt: ausgegeben + gehaltFrei } },
    grenzeFuer: () => ({ fee: 100, salary: 0 }),
  } as never;
}

describe("Kauf mit gekoppeltem Abgang rechnet das Gehalt netto", () => {
  it("ohne Abgang scheitert ein Kauf ueber dem Rahmen", () => {
    expect(pruefeKaufGegenRahmen(rahmen(0, 130), "T", { fee: 5, salary: 2, rosterBefore: 14, laufzeit: 3 }).ok).toBe(false);
  });
  it("mit Abgang (Gehalt 3, schon verkauft) geht ein Kauf mit Gehalt 2 durch: kein Zuwachs, kein Polster", () => {
    // Nach dem Verkauf: ausgegeben 127, frei 3.
    expect(pruefeKaufGegenRahmen(rahmen(3, 127), "T", { fee: 5, salary: 2, rosterBefore: 13, laufzeit: 3, tauschGehalt: 3 }).ok).toBe(true);
  });
  it("mit Abgang 1 und Kauf 2 bleibt der Zuwachs von 1 gesperrt (Rahmen vorher 0)", () => {
    expect(pruefeKaufGegenRahmen(rahmen(1, 129), "T", { fee: 5, salary: 2, rosterBefore: 13, laufzeit: 3, tauschGehalt: 1 }).ok).toBe(false);
  });
});
