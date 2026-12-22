/**
 * „Das kostet dein Team“ im Verhandlungsfenster (Chris 22.12.): Gehälter je Saison mit dem neuen Spieler nach Zahlungsplan und die
 * Töpfe vor und nach der Verpflichtung. Geprüft wird die Rechnung in `lib/market/gehaltsvorschau.ts`.
 */
import { describe, expect, it } from "vitest";

import { jahresplan } from "@/lib/contracts/vertragswert";
import { baueBudgetZeilen, baueGehaltsVorschau, gehaltsAnteilDieseSaison } from "@/lib/market/gehaltsvorschau";

const team = { ersteSaison: 2, betraege: [70, 45, 7] };

describe("Gehälter je Saison", () => {
  it("legt den neuen Vertrag ab der Startsaison auf den Bestand, nach Zahlungsplan verteilt", () => {
    const { zeilen, rahmenHeute } = baueGehaltsVorschau({ team, neu: { gehalt: 10, laufzeit: 4, form: "front_loaded" }, startSaison: 3, gehaltFrei: 5 });
    const plan = jahresplan(10, 4, "front_loaded");
    expect(zeilen.map((zeile) => zeile.saison)).toEqual([2, 3, 4, 5, 6]);
    expect(zeilen[0]).toMatchObject({ bestand: 70, neu: 0, gesamt: 70 });
    expect(zeilen.slice(1).map((zeile) => zeile.neu)).toEqual(plan.map((wert) => Math.round(wert * 100) / 100));
    expect(plan[0]!).toBeGreaterThan(plan[3]!);
    expect(rahmenHeute).toBe(75);
    expect(zeilen[1]!.drueber).toBe(Math.max(0, Math.round((45 + plan[0]! - 75) * 100) / 100));
  });

  it("ohne Deckel und ohne Vertrag bleiben nur die heutigen Verträge", () => {
    const { zeilen, rahmenHeute } = baueGehaltsVorschau({ team, neu: null, startSaison: 2, gehaltFrei: null });
    expect(rahmenHeute).toBeNull();
    expect(zeilen.every((zeile) => zeile.neu === 0 && zeile.drueber === null)).toBe(true);
  });
});

describe("Budgets vorher und nachher", () => {
  it("Ablöse und Handgeld gehen von Kasse und Transferbudget, Gehalt vom Gehaltsbudget, der volle Bonus von der Kasse am Saisonende", () => {
    const zeilen = baueBudgetZeilen({ kasse: 45, summe: 12, transferFrei: 20, gehaltFrei: 7, gehalt: 1.5, prognoseEnde: 60, gehaltDieseSaison: 0.75, bonusMax: 4 });
    expect(zeilen).toEqual([
      { id: "kasse", vorher: 45, nachher: 33 },
      { id: "transfer", vorher: 20, nachher: 8 },
      { id: "gehalt", vorher: 7, nachher: 5.5 },
      { id: "bonus", vorher: null, nachher: 4 },
      { id: "saisonende", vorher: 60, nachher: 43.25 },
    ]);
  });

  it("ohne Deckel, Prognose oder Bonus entfallen die Zeilen", () => {
    const zeilen = baueBudgetZeilen({ kasse: 45, summe: 50, transferFrei: null, gehaltFrei: null, gehalt: null, prognoseEnde: null, gehaltDieseSaison: 0 });
    expect(zeilen).toEqual([{ id: "kasse", vorher: 45, nachher: -5 }]);
  });

  it("wer erst zum Saisonwechsel kommt, kostet in dieser Saison kein Gehalt", () => {
    expect(gehaltsAnteilDieseSaison({} as never, "wechsel")).toBe(0);
  });
});
