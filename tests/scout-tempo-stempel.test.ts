import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scoutTempoFuer, scoutTempoSchalter, stempleScoutTempo } from "@/lib/resolve/scout-tempo";

const ENV = ["OLY_SCOUT_TEMPO", "NEXT_PUBLIC_OLY_SCOUT_TEMPO"] as const;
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

describe("scout-tempo: Stempel und Rueckweg", () => {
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
    expect(scoutTempoSchalter()).toBe("neu");
    process.env.OLY_SCOUT_TEMPO = "alt";
    expect(scoutTempoSchalter()).toBe("alt");
    process.env.OLY_SCOUT_TEMPO = "irgendwas";
    expect(scoutTempoSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleScoutTempo(spielstand());
    expect(gs.seasonState.scoutTempo).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleScoutTempo(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleScoutTempo(spielstand(["md-1"]));
    expect(scoutTempoFuer(gs, "md-1")).toBe("alt");
    expect(scoutTempoFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleScoutTempo(spielstand());
    process.env.OLY_SCOUT_TEMPO = "alt";
    const mitRueckweg = stempleScoutTempo({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(scoutTempoFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(scoutTempoFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (gilt fuer jeden Spielmodus)", () => {
    const gs = stempleScoutTempo({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(scoutTempoFuer(gs, "md-1")).toBe("neu");
  });
});
