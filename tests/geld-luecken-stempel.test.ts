import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { geldLueckenFuer, geldLueckenSchalter, stempleGeldLuecken } from "@/lib/resolve/geld-luecken";

const ENV = ["OLY_GELD_LUECKEN", "NEXT_PUBLIC_OLY_GELD_LUECKEN"] as const;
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

describe("geld-luecken: Stempel und Rueckweg", () => {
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
    expect(geldLueckenSchalter()).toBe("neu");
    process.env.OLY_GELD_LUECKEN = "alt";
    expect(geldLueckenSchalter()).toBe("alt");
    process.env.OLY_GELD_LUECKEN = "irgendwas";
    expect(geldLueckenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleGeldLuecken(spielstand());
    expect(gs.seasonState.geldLuecken).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleGeldLuecken(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt ganz alt (erst ab dem Saisonwechsel)", () => {
    const gs = stempleGeldLuecken(spielstand(["md-1"]));
    expect(geldLueckenFuer(gs, "md-1")).toBe("alt");
    expect(geldLueckenFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleGeldLuecken(spielstand());
    process.env.OLY_GELD_LUECKEN = "alt";
    const mitRueckweg = stempleGeldLuecken({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(geldLueckenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(geldLueckenFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
