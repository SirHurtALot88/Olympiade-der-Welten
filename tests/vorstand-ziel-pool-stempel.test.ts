import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleVorstandZielPool, stempleVorstandZielPoolNeuesSpiel, vorstandZielPoolFuer, vorstandZielPoolSchalter } from "@/lib/resolve/vorstand-ziel-pool";

const ENV = ["OLY_VORSTAND_ZIEL_POOL", "NEXT_PUBLIC_OLY_VORSTAND_ZIEL_POOL"] as const;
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

describe("vorstand-ziel-pool: Stempel und Rueckweg", () => {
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
    expect(vorstandZielPoolSchalter()).toBe("neu");
    process.env.OLY_VORSTAND_ZIEL_POOL = "alt";
    expect(vorstandZielPoolSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Ursprung, idempotent", () => {
    const gs = stempleVorstandZielPoolNeuesSpiel(spielstand());
    expect(gs.seasonState.vorstandZielPool).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVorstandZielPoolNeuesSpiel(gs)).toBe(gs);
    expect(vorstandZielPoolFuer(stempleVorstandZielPool(gs))).toBe("neu");
  });

  it("laufender Spielstand wechselt nie auf neu, auch nicht in der naechsten Saison", () => {
    const gs = stempleVorstandZielPool(spielstand(["md-1"]));
    expect(vorstandZielPoolFuer(gs)).toBe("alt");
    const naechste = stempleVorstandZielPool({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(vorstandZielPoolFuer(naechste)).toBe("alt");
  });

  it("Pool-Spiel behaelt die Regel ueber den Saisonwechsel", () => {
    const gs = stempleVorstandZielPoolNeuesSpiel(spielstand());
    const naechste = stempleVorstandZielPool({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(vorstandZielPoolFuer(naechste)).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVorstandZielPoolNeuesSpiel(spielstand());
    process.env.OLY_VORSTAND_ZIEL_POOL = "alt";
    const mitRueckweg = stempleVorstandZielPool({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vorstandZielPoolFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vorstandZielPoolFuer(mitRueckweg, "md-2")).toBe("alt");
    expect(stempleVorstandZielPoolNeuesSpiel(spielstand()).seasonState.vorstandZielPool?.ursprung).toBeUndefined();
  });
});
