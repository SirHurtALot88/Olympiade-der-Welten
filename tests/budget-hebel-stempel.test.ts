import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { budgetHebelAktivFuer, budgetHebelFuer, budgetHebelNotbremse, budgetHebelSchalter, stempleBudgetHebel } from "@/lib/resolve/budget-hebel";
import type { GameState } from "@/lib/data/olyDataTypes";

const ENV = ["OLY_BUDGET_HEBEL", "NEXT_PUBLIC_OLY_BUDGET_HEBEL"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as unknown as GameState;
}

describe("budget-hebel: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(budgetHebelSchalter()).toBe("neu");
    process.env.OLY_BUDGET_HEBEL = "alt";
    expect(budgetHebelSchalter()).toBe("alt");
    process.env.OLY_BUDGET_HEBEL = "irgendwas";
    expect(budgetHebelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleBudgetHebel(spielstand());
    expect(gs.seasonState.budgetHebel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleBudgetHebel(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt, erst der Saisonwechsel schaltet neu (neuErstAbSaisonwechsel)", () => {
    const gs = stempleBudgetHebel(spielstand(["md-1"]));
    expect(budgetHebelFuer(gs, "md-1")).toBe("alt");
    expect(budgetHebelFuer(gs, "md-2")).toBe("alt");
    expect(budgetHebelAktivFuer(gs)).toBe(false);
    // Saisonwechsel: nichts gewertet, der Stempel der neuen Saison ist „neu“.
    const naechste = stempleBudgetHebel({ ...spielstand(), season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as unknown as GameState);
    expect(naechste.seasonState.budgetHebel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] });
    expect(budgetHebelAktivFuer(naechste)).toBe(true);
  });

  it("Rueckweg: Schalter alt wirkt fuer die naechste Saison, eine gestempelte Saison behaelt ihren Wert", () => {
    const gs = stempleBudgetHebel(spielstand());
    process.env.OLY_BUDGET_HEBEL = "alt";
    const mitRueckweg = stempleBudgetHebel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as unknown as GameState);
    expect(budgetHebelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(budgetHebelFuer(mitRueckweg, "md-2")).toBe("alt");
    const frisch = stempleBudgetHebel({ ...spielstand(), season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as unknown as GameState);
    expect(budgetHebelAktivFuer(frisch)).toBe(false);
  });

  it("Notbremse alt-sofort und aus-sofort: nie aktiv, auch nicht mit Stempel neu", () => {
    const gs = stempleBudgetHebel(spielstand());
    expect(budgetHebelAktivFuer(gs)).toBe(true);
    for (const wort of ["alt-sofort", "aus-sofort"]) {
      process.env.OLY_BUDGET_HEBEL = wort;
      expect(budgetHebelNotbremse()).toBe(true);
      expect(budgetHebelAktivFuer(gs)).toBe(false);
      expect(budgetHebelSchalter()).toBe("alt");
    }
  });

  it("jeder Spielmodus bekommt den Stempel (die Regel haengt nicht am Battle-Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as unknown as GameState;
    expect(stempleBudgetHebel(gs).seasonState.budgetHebel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
