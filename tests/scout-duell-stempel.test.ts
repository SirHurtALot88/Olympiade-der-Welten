import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scoutDuellFuer, scoutDuellSchalter, stempleScoutDuell } from "@/lib/resolve/scout-duell";

const ENV = ["OLY_SCOUT_DUELL", "NEXT_PUBLIC_OLY_SCOUT_DUELL"] as const;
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

describe("scout-duell: Stempel und Rueckweg", () => {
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
    expect(scoutDuellSchalter()).toBe("neu");
    process.env.OLY_SCOUT_DUELL = "alt";
    expect(scoutDuellSchalter()).toBe("alt");
    process.env.OLY_SCOUT_DUELL = "irgendwas";
    expect(scoutDuellSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleScoutDuell(spielstand());
    expect(gs.seasonState.scoutDuell).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleScoutDuell(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleScoutDuell(spielstand(["md-1"]));
    expect(scoutDuellFuer(gs, "md-1")).toBe("alt");
    expect(scoutDuellFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleScoutDuell(spielstand());
    process.env.OLY_SCOUT_DUELL = "alt";
    const mitRueckweg = stempleScoutDuell({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(scoutDuellFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(scoutDuellFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
