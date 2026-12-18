import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiDraftKleinBudgetFuer, kiDraftKleinBudgetSchalter, stempleKiDraftKleinBudget } from "@/lib/resolve/ki-draft-klein-budget";

const ENV = ["OLY_KI_DRAFT_KLEIN_BUDGET", "NEXT_PUBLIC_OLY_KI_DRAFT_KLEIN_BUDGET"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("ki-draft-klein-budget: Stempel und Rueckweg", () => {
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
    expect(kiDraftKleinBudgetSchalter()).toBe("neu");
    process.env.OLY_KI_DRAFT_KLEIN_BUDGET = "alt";
    expect(kiDraftKleinBudgetSchalter()).toBe("alt");
    process.env.OLY_KI_DRAFT_KLEIN_BUDGET = "irgendwas";
    expect(kiDraftKleinBudgetSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiDraftKleinBudget(spielstand());
    expect(gs.seasonState.kiDraftKleinBudget).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiDraftKleinBudget(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiDraftKleinBudget(spielstand(["md-1"]));
    expect(kiDraftKleinBudgetFuer(gs, "md-1")).toBe("alt");
    expect(kiDraftKleinBudgetFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiDraftKleinBudget(spielstand());
    process.env.OLY_KI_DRAFT_KLEIN_BUDGET = "alt";
    const mitRueckweg = stempleKiDraftKleinBudget({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiDraftKleinBudgetFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiDraftKleinBudgetFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (gilt fuer jeden Spielmodus)", () => {
    const gs = stempleKiDraftKleinBudget({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kiDraftKleinBudgetFuer(gs, "md-1")).toBe("neu");
  });
});
