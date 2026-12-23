import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sozialBausteinFuer, sozialBausteinSchalter, stempleSozialBaustein, stempleSozialBausteinNeuesSpiel } from "@/lib/resolve/sozial-baustein";

const ENV = ["OLY_SOZIAL_BAUSTEIN", "NEXT_PUBLIC_OLY_SOZIAL_BAUSTEIN"] as const;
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

describe("sozial-baustein: Stempel und Rueckweg", () => {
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
    expect(sozialBausteinSchalter()).toBe("neu");
    process.env.OLY_SOZIAL_BAUSTEIN = "alt";
    expect(sozialBausteinSchalter()).toBe("alt");
    process.env.OLY_SOZIAL_BAUSTEIN = "irgendwas";
    expect(sozialBausteinSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleSozialBausteinNeuesSpiel(spielstand());
    expect(gs.seasonState.sozialBaustein).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSozialBausteinNeuesSpiel(gs)).toBe(gs);
    expect(stempleSozialBaustein(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Marke bleibt alt, auch nach dem Laden", () => {
    const gs = stempleSozialBaustein(spielstand(["md-1"]));
    expect(sozialBausteinFuer(gs, "md-2")).toBe("alt");
    expect(sozialBausteinFuer(spielstand(), "md-1")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSozialBausteinNeuesSpiel(spielstand());
    process.env.OLY_SOZIAL_BAUSTEIN = "alt";
    const mitRueckweg = stempleSozialBaustein({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(sozialBausteinFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(sozialBausteinFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
