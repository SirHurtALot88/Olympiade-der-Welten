import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftRuecklageFestFuer, draftRuecklageFestSchalter, stempleDraftRuecklageFest } from "@/lib/resolve/draft-ruecklage-fest";

const ENV = ["OLY_DRAFT_RUECKLAGE_FEST", "NEXT_PUBLIC_OLY_DRAFT_RUECKLAGE_FEST"] as const;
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

describe("draft-ruecklage-fest: Stempel und Rueckweg", () => {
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
    expect(draftRuecklageFestSchalter()).toBe("neu");
    process.env.OLY_DRAFT_RUECKLAGE_FEST = "alt";
    expect(draftRuecklageFestSchalter()).toBe("alt");
    process.env.OLY_DRAFT_RUECKLAGE_FEST = "irgendwas";
    expect(draftRuecklageFestSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleDraftRuecklageFest(spielstand());
    expect(gs.seasonState.draftRuecklageFest).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleDraftRuecklageFest(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleDraftRuecklageFest(spielstand(["md-1"]));
    expect(draftRuecklageFestFuer(gs, "md-1")).toBe("alt");
    expect(draftRuecklageFestFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleDraftRuecklageFest(spielstand());
    process.env.OLY_DRAFT_RUECKLAGE_FEST = "alt";
    const mitRueckweg = stempleDraftRuecklageFest({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(draftRuecklageFestFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(draftRuecklageFestFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
