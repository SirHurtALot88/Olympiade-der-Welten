import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { moralAbsageFuer, moralAbsageSchalter, stempleMoralAbsage } from "@/lib/resolve/moral-absage";

const ENV = ["OLY_MORAL_ABSAGE", "NEXT_PUBLIC_OLY_MORAL_ABSAGE"] as const;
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

describe("moral-absage: Stempel und Rueckweg", () => {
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
    expect(moralAbsageSchalter()).toBe("neu");
    process.env.OLY_MORAL_ABSAGE = "alt";
    expect(moralAbsageSchalter()).toBe("alt");
    process.env.OLY_MORAL_ABSAGE = "irgendwas";
    expect(moralAbsageSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleMoralAbsage(spielstand());
    expect(gs.seasonState.moralAbsage).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleMoralAbsage(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt alt, auch am naechsten Spieltag", () => {
    const gs = stempleMoralAbsage(spielstand(["md-1"]));
    expect(moralAbsageFuer(gs, "md-1")).toBe("alt");
    expect(moralAbsageFuer(gs, "md-2")).toBe("alt");
  });

  it("naechste Saison: neu", () => {
    const alt = stempleMoralAbsage(spielstand(["md-1"])) as { seasonState: Record<string, unknown> };
    const folge = stempleMoralAbsage({ ...alt, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...alt.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(moralAbsageFuer(folge, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleMoralAbsage(spielstand());
    process.env.OLY_MORAL_ABSAGE = "alt";
    const mitRueckweg = stempleMoralAbsage({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(moralAbsageFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(moralAbsageFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
