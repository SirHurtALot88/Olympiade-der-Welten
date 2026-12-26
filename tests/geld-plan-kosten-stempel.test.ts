import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { geldPlanKostenFuer, geldPlanKostenSchalter, stempleGeldPlanKosten } from "@/lib/resolve/geld-plan-kosten";

const ENV = ["OLY_GELD_PLAN_KOSTEN", "NEXT_PUBLIC_OLY_GELD_PLAN_KOSTEN"] as const;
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

describe("geld-plan-kosten: Stempel und Rueckweg", () => {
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
    expect(geldPlanKostenSchalter()).toBe("neu");
    process.env.OLY_GELD_PLAN_KOSTEN = "alt";
    expect(geldPlanKostenSchalter()).toBe("alt");
    process.env.OLY_GELD_PLAN_KOSTEN = "irgendwas";
    expect(geldPlanKostenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleGeldPlanKosten(spielstand());
    expect(gs.seasonState.geldPlanKosten).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleGeldPlanKosten(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt alt, erst der Saisonwechsel schaltet", () => {
    const gs = stempleGeldPlanKosten(spielstand(["md-1"]));
    expect(geldPlanKostenFuer(gs, "md-1")).toBe("alt");
    expect(geldPlanKostenFuer(gs, "md-2")).toBe("alt");
    const naechste = { ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never;
    expect(geldPlanKostenFuer(stempleGeldPlanKosten(naechste), "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleGeldPlanKosten(spielstand());
    process.env.OLY_GELD_PLAN_KOSTEN = "alt";
    const mitRueckweg = stempleGeldPlanKosten({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(geldPlanKostenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(geldPlanKostenFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
