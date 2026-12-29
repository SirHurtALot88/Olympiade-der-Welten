import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gemeinsamerMarktFuer, gemeinsamerMarktSchalter, stempleGemeinsamerMarkt } from "@/lib/resolve/gemeinsamer-markt";

const ENV = ["OLY_GEMEINSAMER_MARKT", "NEXT_PUBLIC_OLY_GEMEINSAMER_MARKT"] as const;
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

describe("gemeinsamer-markt: Stempel und Rueckweg", () => {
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
    expect(gemeinsamerMarktSchalter()).toBe("neu");
    process.env.OLY_GEMEINSAMER_MARKT = "alt";
    expect(gemeinsamerMarktSchalter()).toBe("alt");
    process.env.OLY_GEMEINSAMER_MARKT = "irgendwas";
    expect(gemeinsamerMarktSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleGemeinsamerMarkt(spielstand());
    expect(gs.seasonState.gemeinsamerMarkt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleGemeinsamerMarkt(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt bis zum Saisonwechsel alt, die neue Saison ist neu", () => {
    const gs = stempleGemeinsamerMarkt(spielstand(["md-1"]));
    expect(gemeinsamerMarktFuer(gs, "md-1")).toBe("alt");
    expect(gemeinsamerMarktFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleGemeinsamerMarkt({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(gemeinsamerMarktFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleGemeinsamerMarkt(spielstand());
    process.env.OLY_GEMEINSAMER_MARKT = "alt";
    const mitRueckweg = stempleGemeinsamerMarkt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(gemeinsamerMarktFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(gemeinsamerMarktFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
