import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gehaltsMarktAktivFuer, gehaltsMarktFuer, gehaltsMarktSchalter, stempleGehaltsMarkt } from "@/lib/resolve/gehalts-markt";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_GEHALTS_MARKT", "NEXT_PUBLIC_OLY_GEHALTS_MARKT", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as unknown as GameState;
}

describe("gehalts-markt: Stempel und Rueckweg", () => {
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

  it("Schalter: Standard alt, neu/an = neu, alt/aus = alt", () => {
    expect(gehaltsMarktSchalter()).toBe("alt");
    process.env.OLY_GEHALTS_MARKT = "neu";
    expect(gehaltsMarktSchalter()).toBe("neu");
    process.env.OLY_GEHALTS_MARKT = "alt";
    expect(gehaltsMarktSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn (Standard alt), idempotent", () => {
    const gs = stempleGehaltsMarkt(spielstand());
    expect(gs.seasonState.gehaltsMarkt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleGehaltsMarkt(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt auf neu", () => {
    process.env.OLY_GEHALTS_MARKT = "neu";
    const gs = stempleGehaltsMarkt(spielstand(["md-1"]));
    expect(gehaltsMarktFuer(gs, "md-1")).toBe("alt");
    expect(gehaltsMarktFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_GEHALTS_MARKT = "neu";
    const gs = stempleGehaltsMarkt(spielstand());
    process.env.OLY_GEHALTS_MARKT = "alt";
    const mitRueckweg = stempleGehaltsMarkt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(gehaltsMarktFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(gehaltsMarktFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("aktiv nur mit Stempel neu UND Oberschalter OLY_VERHANDLUNG=neu; Notbremse alt-sofort", () => {
    process.env.OLY_GEHALTS_MARKT = "neu";
    process.env.OLY_VERHANDLUNG = "alt";
    const gs = stempleGehaltsMarkt(stempleVerhandlungRegel(spielstand()));
    expect(gehaltsMarktAktivFuer(gs)).toBe(false);
    process.env.OLY_VERHANDLUNG = "neu";
    const gs2 = stempleGehaltsMarkt(stempleVerhandlungRegel(spielstand()));
    expect(gehaltsMarktAktivFuer(gs2)).toBe(true);
    expect(gehaltsMarktAktivFuer(null)).toBe(false);
    process.env.OLY_GEHALTS_MARKT = "alt-sofort";
    expect(gehaltsMarktAktivFuer(gs2)).toBe(false);
  });

  it("gilt in jedem Modus (Vertraege und Gehaelter gibt es auch im Manager-Modus)", () => {
    const gs = stempleGehaltsMarkt({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never) as never as { seasonState: { gehaltsMarkt?: unknown } };
    expect(gs.seasonState.gehaltsMarkt).toBeTruthy();
  });
});
