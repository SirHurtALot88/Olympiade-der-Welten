import { describe, expect, it } from "vitest";

import { gebaeudeVomVorstandFreigegeben, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";

// Nur die Felder, die die reine Frage liest.
function stand(teil: { gedeckelt: boolean; frei: number; nutzbar?: number; stufe?: string; alleAufEineKarte?: boolean }): VorstandBudgetStand {
  return {
    gedeckelt: teil.gedeckelt,
    stufe: teil.stufe ?? "normal",
    alleAufEineKarte: { aktiv: teil.alleAufEineKarte ?? false },
    investition: { frei: teil.frei },
    bau: { nutzbar: teil.nutzbar ?? 0 },
  } as unknown as VorstandBudgetStand;
}

describe("gebaeudeVomVorstandFreigegeben (Inbox „Upgrade möglich“ nur wenn bezahlbar)", () => {
  it("meldet nichts, wenn der Vorstand 0 C frei gibt und der Bau 7,9 C kostet", () => {
    expect(gebaeudeVomVorstandFreigegeben(stand({ gedeckelt: true, frei: 0 }), 7.9)).toBe(false);
  });
  it("zählt die nutzbare Baufreigabe zum freien Topf", () => {
    expect(gebaeudeVomVorstandFreigegeben(stand({ gedeckelt: true, frei: 2, nutzbar: 6 }), 7.9)).toBe(true);
  });
  it("Sparauflage sperrt, außer „Alles auf eine Karte“ ist aktiv", () => {
    expect(gebaeudeVomVorstandFreigegeben(stand({ gedeckelt: true, frei: 50, stufe: "sparauflage" }), 5)).toBe(false);
    expect(gebaeudeVomVorstandFreigegeben(stand({ gedeckelt: true, frei: 50, stufe: "sparauflage", alleAufEineKarte: true }), 5)).toBe(true);
  });
  it("ohne Deckel geht alles", () => {
    expect(gebaeudeVomVorstandFreigegeben(stand({ gedeckelt: false, frei: 0 }), 99)).toBe(true);
  });
});
