import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiFensterPlanAktivFuer, kiFensterPlanFuer, kiFensterPlanSchalter, stempleKiFensterPlan, stempleKiFensterPlanNeuesSpiel } from "@/lib/resolve/ki-fenster-plan";

const ENV = ["OLY_KI_FENSTER_PLAN", "NEXT_PUBLIC_OLY_KI_FENSTER_PLAN"] as const;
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

describe("ki-fenster-plan: Stempel und Rueckweg", () => {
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
    expect(kiFensterPlanSchalter()).toBe("neu");
    process.env.OLY_KI_FENSTER_PLAN = "alt";
    expect(kiFensterPlanSchalter()).toBe("alt");
    process.env.OLY_KI_FENSTER_PLAN = "irgendwas";
    expect(kiFensterPlanSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiFensterPlanNeuesSpiel(spielstand());
    expect(gs.seasonState.kiFensterPlan).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiFensterPlanNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand: Laden und Spieltag schalten nie auf neu", () => {
    const gs = stempleKiFensterPlan(spielstand(["md-1"]));
    expect(kiFensterPlanFuer(gs, "md-1")).toBe("alt");
    expect(kiFensterPlanFuer(gs, "md-2")).toBe("alt");
    expect(kiFensterPlanAktivFuer(spielstand())).toBe(false);
  });

  it("neues Spiel behaelt die Regel beim Laden", () => {
    const gs = stempleKiFensterPlan(stempleKiFensterPlanNeuesSpiel(spielstand()));
    expect(kiFensterPlanAktivFuer(gs)).toBe(true);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; alt-sofort sofort", () => {
    const gs = stempleKiFensterPlanNeuesSpiel(spielstand());
    process.env.OLY_KI_FENSTER_PLAN = "alt";
    const mitRueckweg = stempleKiFensterPlan({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiFensterPlanFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiFensterPlanFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_KI_FENSTER_PLAN = "alt-sofort";
    expect(kiFensterPlanAktivFuer(gs)).toBe(false);
  });
});
