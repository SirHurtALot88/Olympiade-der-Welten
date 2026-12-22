import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scoutSpannenAktivFuer, scoutSpannenFuer, scoutSpannenSchalter, stempleScoutSpannen, stempleScoutSpannenNeuesSpiel } from "@/lib/resolve/scout-spannen";

const ENV = ["OLY_SCOUT_SPANNEN", "NEXT_PUBLIC_OLY_SCOUT_SPANNEN"] as const;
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

describe("scout-spannen: Stempel und Rueckweg", () => {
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
    expect(scoutSpannenSchalter()).toBe("neu");
    process.env.OLY_SCOUT_SPANNEN = "alt";
    expect(scoutSpannenSchalter()).toBe("alt");
    process.env.OLY_SCOUT_SPANNEN = "irgendwas";
    expect(scoutSpannenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleScoutSpannenNeuesSpiel(spielstand());
    expect(gs.seasonState.scoutSpannen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleScoutSpannen(gs)).toBe(gs);
    expect(scoutSpannenAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, egal was der Server sagt", () => {
    const gs = stempleScoutSpannen(spielstand(["md-1"]));
    expect(scoutSpannenFuer(gs, "md-2")).toBe("alt");
    expect(scoutSpannenAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, alt-sofort sofort", () => {
    const gs = stempleScoutSpannenNeuesSpiel(spielstand());
    process.env.OLY_SCOUT_SPANNEN = "alt";
    const mitRueckweg = stempleScoutSpannen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(scoutSpannenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(scoutSpannenFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_SCOUT_SPANNEN = "alt-sofort";
    expect(scoutSpannenAktivFuer(gs)).toBe(false);
  });

});
