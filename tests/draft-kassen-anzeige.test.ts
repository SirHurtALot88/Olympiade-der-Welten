import { describe, expect, it } from "vitest";
import type { VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { anzeigeBudgetStand, draftKasseAus, draftKasseMehr, draftKassenPlaetze } from "@/lib/finance/draft-kassen-anzeige";
import { pruefeGebaeudeGegenStand } from "@/lib/finance/vorstand-budgetfreigabe";

/** Die Zahlen aus Chris' Bild (23.12.): 81,8 Vorstandsbetrag + 399,4 freie Kasse = 481,2. */
function stand(ausgegebenGehalt = 0, frei = 399.4): VorstandBudgetStand {
  return {
    gedeckelt: true,
    investition: { gesamt: 423.2, ausgegeben: 0, frei, freiAbloese: frei, gesperrt: 447 - frei },
    gehalt: { gesamt: Math.max(81.8, ausgegebenGehalt) + Math.max(0, frei - Math.max(0, ausgegebenGehalt - 63.3)), ausgegeben: ausgegebenGehalt, frei: 0, haltbarFeste: 63.3, haltbarPufferRoh: frei },
  } as unknown as VorstandBudgetStand;
}
const spiel = (status: string | null) => ({ season: { id: "season-1" }, seasonState: status ? { ligaDraft: { status } } : {}, rosters: [], teams: [] }) as never;

describe("Budget im Startdraft: gezeigt wird Vorstandsbetrag und gemeinsame Kasse", () => {
  it("Gehaltstopf ohne die ganze Kasse, Transfertopf = freie Kasse, zweimal angewendet gleich", () => {
    const a = anzeigeBudgetStand(spiel("laeuft"), stand());
    expect(a.gehalt.gesamt).toBe(81.8);
    expect(a.gehalt.frei).toBe(81.8);
    expect(a.investition.gesamt).toBe(399.4);
    expect(anzeigeBudgetStand(spiel("laeuft"), a)).toEqual(a);
  });

  it("nach Picks ueber dem Sockel: Gehaltstopf = gebundene Gehaelter, Kasse kleiner", () => {
    const a = anzeigeBudgetStand(spiel("laeuft"), stand(100, 250));
    expect(a.gehalt.gesamt).toBe(100);
    expect(a.gehalt.frei).toBe(0);
    expect(a.investition.gesamt).toBe(250);
  });

  it("ausserhalb des Startdrafts unveraendert", () => {
    const s = stand();
    expect(anzeigeBudgetStand(spiel(null), s)).toBe(s);
    expect(anzeigeBudgetStand(spiel("fertig"), s)).toBe(s);
    expect(draftKasseAus(spiel("fertig"), s)).toBeNull();
  });

  it("Kader-Ausblick: Gehaelter bis zum Sockel kosten die Kasse nichts", () => {
    expect(Math.floor(draftKassenPlaetze({ frei: 399.4, sockel: 63.3, pflicht: 12 }, 25, 7.2))).toBe(14);
    expect(Math.floor(draftKassenPlaetze({ frei: 100, sockel: 63.3, pflicht: 12 }, 25, 1))).toBe(4);
  });

  it("neues Gehalt belastet die Kasse nur ueber dem Sockel", () => {
    const k = { frei: 100, sockel: 60, pflicht: 12 };
    expect(draftKasseMehr(k, 0, 50)).toBe(0);
    expect(draftKasseMehr(k, 50, 25)).toBe(15);
    expect(draftKasseMehr(k, 80, 10)).toBe(10);
  });
  it("Gebaeude: `freiGebaeude` begrenzt, ohne das Feld zaehlt `frei`", () => {
    const basis = { gedeckelt: true, stufe: "hoch", alleAufEineKarte: { aktiv: false }, investition: { frei: 40 } };
    expect(pruefeGebaeudeGegenStand(basis as never, "M-M", 30).ok).toBe(true);
    expect(pruefeGebaeudeGegenStand({ ...basis, investition: { frei: 40, freiGebaeude: 20 } } as never, "M-M", 30).ok).toBe(false);
  });
});
