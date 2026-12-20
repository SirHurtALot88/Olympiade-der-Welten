import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gehaltsModellAktivFuer, gehaltsModellFuer, gehaltsModellSchalter, stempleGehaltsModell } from "@/lib/resolve/gehalts-modell";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_GEHALTSMODELL", "NEXT_PUBLIC_OLY_GEHALTSMODELL", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG"] as const;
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

describe("gehalts-modell: Stempel und Rueckweg", () => {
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

  it("Schalter: Standard alt, lage/neu/an = lage, alt/aus = alt", () => {
    expect(gehaltsModellSchalter()).toBe("alt");
    process.env.OLY_GEHALTSMODELL = "lage";
    expect(gehaltsModellSchalter()).toBe("lage");
    process.env.OLY_GEHALTSMODELL = "neu";
    expect(gehaltsModellSchalter()).toBe("lage");
    process.env.OLY_GEHALTSMODELL = "alt";
    expect(gehaltsModellSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn (Standard alt), idempotent", () => {
    const gs = stempleGehaltsModell(spielstand());
    expect(gs.seasonState.gehaltsModell).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleGehaltsModell(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt auf lage", () => {
    process.env.OLY_GEHALTSMODELL = "lage";
    const gs = stempleGehaltsModell(spielstand(["md-1"]));
    expect(gehaltsModellFuer(gs, "md-1")).toBe("alt");
    expect(gehaltsModellFuer(gs, "md-2")).toBe("lage");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_GEHALTSMODELL = "lage";
    const gs = stempleGehaltsModell(spielstand());
    process.env.OLY_GEHALTSMODELL = "alt";
    const mitRueckweg = stempleGehaltsModell({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(gehaltsModellFuer(mitRueckweg, "md-1")).toBe("lage");
    expect(gehaltsModellFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("aktiv nur mit Stempel lage UND Oberschalter OLY_VERHANDLUNG=neu; Notbremse alt-sofort", () => {
    process.env.OLY_GEHALTSMODELL = "lage";
    // Der Oberschalter steht seit #2615 standardmäßig auf neu: der Rückweg „alt“ ist hier ausdrücklich gesetzt.
    process.env.OLY_VERHANDLUNG = "alt";
    const gs = stempleGehaltsModell(stempleVerhandlungRegel(spielstand()));
    expect(gehaltsModellAktivFuer(gs)).toBe(false);
    process.env.OLY_VERHANDLUNG = "neu";
    const gs2 = stempleGehaltsModell(stempleVerhandlungRegel(spielstand()));
    expect(gehaltsModellAktivFuer(gs2)).toBe(true);
    expect(gehaltsModellAktivFuer(null)).toBe(false);
    process.env.OLY_GEHALTSMODELL = "alt-sofort";
    expect(gehaltsModellAktivFuer(gs2)).toBe(false);
  });
});
