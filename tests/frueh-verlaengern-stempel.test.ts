import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleFruehVerlaengern, stempleFruehVerlaengernNeuesSpiel, fruehVerlaengernAktivFuer, fruehVerlaengernFuer, fruehVerlaengernSchalter } from "@/lib/resolve/frueh-verlaengern";

const ENV = ["OLY_FRUEH_VERLAENGERN", "NEXT_PUBLIC_OLY_FRUEH_VERLAENGERN"] as const;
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

describe("frueh-verlaengern: Stempel und Rueckweg", () => {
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
    expect(fruehVerlaengernSchalter()).toBe("neu");
    process.env.OLY_FRUEH_VERLAENGERN = "alt";
    expect(fruehVerlaengernSchalter()).toBe("alt");
    process.env.OLY_FRUEH_VERLAENGERN = "irgendwas";
    expect(fruehVerlaengernSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleFruehVerlaengernNeuesSpiel(spielstand());
    expect(gs.seasonState.fruehVerlaengern).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleFruehVerlaengern(gs)).toBe(gs);
    expect(fruehVerlaengernAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch bei leerem Schalter", () => {
    const gs = stempleFruehVerlaengern(spielstand(["md-1"]));
    expect(fruehVerlaengernAktivFuer(gs)).toBe(false);
  });

  it("laufender Spielstand mit `laufend`: ab dem naechsten Spieltag neu, Gebuchtes bleibt alt", () => {
    const alt = stempleFruehVerlaengern(spielstand(["md-1"]));
    process.env.OLY_FRUEH_VERLAENGERN = "laufend";
    const gs = stempleFruehVerlaengern(alt);
    expect(fruehVerlaengernFuer(gs, "md-1")).toBe("alt");
    expect(fruehVerlaengernFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg und Notbremse", () => {
    const gs = stempleFruehVerlaengernNeuesSpiel(spielstand());
    process.env.OLY_FRUEH_VERLAENGERN = "alt";
    const mitRueckweg = stempleFruehVerlaengern({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(fruehVerlaengernFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(fruehVerlaengernFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_FRUEH_VERLAENGERN = "alt-sofort";
    expect(fruehVerlaengernAktivFuer(gs)).toBe(false);
  });
});
