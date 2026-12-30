import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bestechungFuer, bestechungSchalter, stempleBestechung } from "@/lib/resolve/bestechung";

const ENV = ["OLY_BESTECHUNG", "NEXT_PUBLIC_OLY_BESTECHUNG"] as const;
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

describe("bestechung: Stempel und Rueckweg", () => {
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
    expect(bestechungSchalter()).toBe("neu");
    process.env.OLY_BESTECHUNG = "alt";
    expect(bestechungSchalter()).toBe("alt");
    process.env.OLY_BESTECHUNG = "irgendwas";
    expect(bestechungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleBestechung(spielstand());
    expect(gs.seasonState.bestechungBrief).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleBestechung(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt alt, ab dem Saisonwechsel neu", () => {
    const gs = stempleBestechung(spielstand(["md-1"]));
    expect(bestechungFuer(gs, "md-2")).toBe("alt");
    expect(bestechungFuer(stempleBestechung(gs), "md-3")).toBe("alt");
    const naechste = { ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } };
    expect(bestechungFuer(stempleBestechung(naechste), "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleBestechung(spielstand());
    process.env.OLY_BESTECHUNG = "alt";
    const mitRueckweg = stempleBestechung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(bestechungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(bestechungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: die Regel gilt nicht (Stempel alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(bestechungFuer(stempleBestechung(gs), "md-1")).toBe("alt");
  });
});
