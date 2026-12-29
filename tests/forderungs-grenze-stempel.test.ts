import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { forderungsGrenzeFuer, forderungsGrenzeSchalter, stempleForderungsGrenze } from "@/lib/resolve/forderungs-grenze";

const ENV = ["OLY_FORDERUNGS_GRENZE", "NEXT_PUBLIC_OLY_FORDERUNGS_GRENZE"] as const;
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

describe("forderungs-grenze: Stempel und Rueckweg", () => {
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
    expect(forderungsGrenzeSchalter()).toBe("neu");
    process.env.OLY_FORDERUNGS_GRENZE = "alt";
    expect(forderungsGrenzeSchalter()).toBe("alt");
    process.env.OLY_FORDERUNGS_GRENZE = "irgendwas";
    expect(forderungsGrenzeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleForderungsGrenze(spielstand());
    expect(gs.seasonState.forderungsGrenze).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleForderungsGrenze(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleForderungsGrenze(spielstand(["md-1"]));
    expect(forderungsGrenzeFuer(gs, "md-1")).toBe("alt");
    expect(forderungsGrenzeFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleForderungsGrenze(spielstand());
    process.env.OLY_FORDERUNGS_GRENZE = "alt";
    const mitRueckweg = stempleForderungsGrenze({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(forderungsGrenzeFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(forderungsGrenzeFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
