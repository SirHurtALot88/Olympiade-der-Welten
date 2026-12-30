import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spurtDraengelnFuer, spurtDraengelnSchalter, spurtDraengelnUmschlag, stempleSpurtDraengeln, stempleSpurtDraengelnNeuesSpiel } from "@/lib/resolve/spurt-draengeln";

const ENV = ["OLY_SPURT_DRAENGELN", "NEXT_PUBLIC_OLY_SPURT_DRAENGELN"] as const;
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

describe("spurt-draengeln: Stempel und Rueckweg", () => {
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
    expect(spurtDraengelnSchalter()).toBe("neu");
    process.env.OLY_SPURT_DRAENGELN = "alt";
    expect(spurtDraengelnSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSpurtDraengelnNeuesSpiel(spielstand());
    expect(gs.seasonState.spurtDraengeln).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSpurtDraengelnNeuesSpiel(gs)).toBe(gs);
    expect(spurtDraengelnUmschlag(gs, "md-1")).toEqual({ spurtDraengeln: "ja" });
  });

  it("laufender Spielstand bleibt alt, auch beim Laden", () => {
    const geladen = stempleSpurtDraengeln(spielstand(["md-1"]));
    expect(spurtDraengelnFuer(geladen, "md-2")).toBe("alt");
    expect(spurtDraengelnUmschlag(geladen, "md-2")).toEqual({});
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSpurtDraengelnNeuesSpiel(spielstand());
    process.env.OLY_SPURT_DRAENGELN = "alt";
    const mitRueckweg = stempleSpurtDraengeln({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(spurtDraengelnFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(spurtDraengelnFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
