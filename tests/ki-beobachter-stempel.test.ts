import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiBeobachterAktivFuer, kiBeobachterFuer, kiBeobachterSchalter, stempleKiBeobachter, stempleKiBeobachterNeuesSpiel } from "@/lib/resolve/ki-beobachter";

const ENV = ["OLY_KI_BEOBACHTER", "NEXT_PUBLIC_OLY_KI_BEOBACHTER"] as const;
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

describe("ki-beobachter: Stempel und Rueckweg", () => {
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
    expect(kiBeobachterSchalter()).toBe("neu");
    process.env.OLY_KI_BEOBACHTER = "alt";
    expect(kiBeobachterSchalter()).toBe("alt");
    process.env.OLY_KI_BEOBACHTER = "irgendwas";
    expect(kiBeobachterSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiBeobachterNeuesSpiel(spielstand());
    expect(gs.seasonState.kiBeobachter).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiBeobachterNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand: Laden und Spieltag schalten nie auf neu", () => {
    const gs = stempleKiBeobachter(spielstand(["md-1"]));
    expect(kiBeobachterFuer(gs, "md-1")).toBe("alt");
    expect(kiBeobachterFuer(gs, "md-2")).toBe("alt");
    expect(kiBeobachterAktivFuer(spielstand())).toBe(false);
  });

  it("neues Spiel behaelt die Regel beim Laden", () => {
    const gs = stempleKiBeobachter(stempleKiBeobachterNeuesSpiel(spielstand()));
    expect(kiBeobachterAktivFuer(gs)).toBe(true);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; alt-sofort sofort", () => {
    const gs = stempleKiBeobachterNeuesSpiel(spielstand());
    process.env.OLY_KI_BEOBACHTER = "alt";
    const mitRueckweg = stempleKiBeobachter({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiBeobachterFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiBeobachterFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_KI_BEOBACHTER = "alt-sofort";
    expect(kiBeobachterAktivFuer(gs)).toBe(false);
  });
});
