import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { erstVerlaengernFuer, erstVerlaengernSchalter, stempleErstVerlaengern } from "@/lib/resolve/erst-verlaengern";

const ENV = ["OLY_ERST_VERLAENGERN", "NEXT_PUBLIC_OLY_ERST_VERLAENGERN"] as const;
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

describe("erst-verlaengern: Stempel und Rueckweg", () => {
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
    expect(erstVerlaengernSchalter()).toBe("neu");
    process.env.OLY_ERST_VERLAENGERN = "alt";
    expect(erstVerlaengernSchalter()).toBe("alt");
    process.env.OLY_ERST_VERLAENGERN = "irgendwas";
    expect(erstVerlaengernSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleErstVerlaengern(spielstand());
    expect(gs.seasonState.erstVerlaengern).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleErstVerlaengern(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt bis zum Saisonwechsel alt, die neue Saison ist neu", () => {
    const gs = stempleErstVerlaengern(spielstand(["md-1"]));
    expect(erstVerlaengernFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleErstVerlaengern({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(erstVerlaengernFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleErstVerlaengern(spielstand());
    process.env.OLY_ERST_VERLAENGERN = "alt";
    const mitRueckweg = stempleErstVerlaengern({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(erstVerlaengernFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(erstVerlaengernFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
