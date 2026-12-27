import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vermittlerBieterAktivFuer, vermittlerBieterFuer, vermittlerBieterSchalter, stempleVermittlerBieter, stempleVermittlerBieterNeuesSpiel } from "@/lib/resolve/vermittler-bieter";

const ENV = ["OLY_VERMITTLER_BIETER", "NEXT_PUBLIC_OLY_VERMITTLER_BIETER"] as const;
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

describe("vermittler-bieter: Stempel und Rueckweg", () => {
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
    expect(vermittlerBieterSchalter()).toBe("neu");
    process.env.OLY_VERMITTLER_BIETER = "alt";
    expect(vermittlerBieterSchalter()).toBe("alt");
    process.env.OLY_VERMITTLER_BIETER = "irgendwas";
    expect(vermittlerBieterSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Ursprungsmarke, idempotent", () => {
    const gs = stempleVermittlerBieterNeuesSpiel(spielstand());
    expect(gs.seasonState.vermittlerBieter).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVermittlerBieterNeuesSpiel(gs)).toBe(gs);
    expect(vermittlerBieterAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch wenn der Server neu sagt", () => {
    const gs = stempleVermittlerBieter(spielstand(["md-1"]));
    expect(vermittlerBieterFuer(gs, "md-2")).toBe("alt");
    expect(vermittlerBieterAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; alt-sofort sofort", () => {
    const gs = stempleVermittlerBieterNeuesSpiel(spielstand());
    process.env.OLY_VERMITTLER_BIETER = "alt";
    const mitRueckweg = stempleVermittlerBieter({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vermittlerBieterFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vermittlerBieterFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_VERMITTLER_BIETER = "alt-sofort";
    expect(vermittlerBieterAktivFuer(gs, "md-1")).toBe(false);
  });

  it("alter Manager-Spielstand bekommt beim Laden nur den alten Wert", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(vermittlerBieterAktivFuer(stempleVermittlerBieter(gs))).toBe(false);
  });
});
