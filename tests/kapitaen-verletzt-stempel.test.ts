import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kapitaenVerletztFuer, kapitaenVerletztSchalter, stempleKapitaenVerletzt, stempleKapitaenVerletztNeuesSpiel } from "@/lib/resolve/kapitaen-verletzt";

const ENV = ["OLY_KAPITAEN_VERLETZT", "NEXT_PUBLIC_OLY_KAPITAEN_VERLETZT"] as const;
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

describe("kapitaen-verletzt: Stempel und Rueckweg", () => {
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
    expect(kapitaenVerletztSchalter()).toBe("neu");
    process.env.OLY_KAPITAEN_VERLETZT = "alt";
    expect(kapitaenVerletztSchalter()).toBe("alt");
    process.env.OLY_KAPITAEN_VERLETZT = "irgendwas";
    expect(kapitaenVerletztSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKapitaenVerletztNeuesSpiel(spielstand());
    expect(gs.seasonState.kapitaenVerletzt).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKapitaenVerletztNeuesSpiel(gs)).toBe(gs);
    expect(stempleKapitaenVerletzt(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Marke bleibt alt, auch nach dem Laden", () => {
    const gs = stempleKapitaenVerletzt(spielstand(["md-1"]));
    expect(kapitaenVerletztFuer(gs, "md-2")).toBe("alt");
    expect(kapitaenVerletztFuer(spielstand(), "md-1")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKapitaenVerletztNeuesSpiel(spielstand());
    process.env.OLY_KAPITAEN_VERLETZT = "alt";
    const mitRueckweg = stempleKapitaenVerletzt({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kapitaenVerletztFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kapitaenVerletztFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
