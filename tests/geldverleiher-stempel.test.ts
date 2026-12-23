import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  geldverleiherAktivFuer,
  geldverleiherFuer,
  geldverleiherSchalter,
  stempleGeldverleiher,
  stempleGeldverleiherNeuesSpiel,
} from "@/lib/resolve/geldverleiher";

const ENV = ["OLY_GELDVERLEIHER", "NEXT_PUBLIC_OLY_GELDVERLEIHER"] as const;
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

describe("geldverleiher: Stempel und Rueckweg", () => {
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
    expect(geldverleiherSchalter()).toBe("neu");
    process.env.OLY_GELDVERLEIHER = "alt";
    expect(geldverleiherSchalter()).toBe("alt");
    process.env.OLY_GELDVERLEIHER = "irgendwas";
    expect(geldverleiherSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent, auch nach dem Laden", () => {
    const gs = stempleGeldverleiherNeuesSpiel(spielstand());
    expect(gs.seasonState.geldverleiher).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleGeldverleiherNeuesSpiel(gs)).toBe(gs);
    expect(stempleGeldverleiher(gs)).toBe(gs);
    expect(geldverleiherAktivFuer(gs)).toBe(true);
  });

  it("nur neue Spiele: ein laufender Spielstand bleibt alt, auch wenn der Server neu sagt", () => {
    const laufend = stempleGeldverleiher(spielstand(["md-1"]));
    expect(geldverleiherFuer(laufend, "md-2")).toBe("alt");
    expect(geldverleiherAktivFuer(laufend)).toBe(false);
    expect(stempleGeldverleiherNeuesSpiel(laufend).seasonState.geldverleiher?.ursprung).toBeUndefined();
  });

  it("Rueckweg: Schalter alt legt neue Spiele ohne Regel an, wirkt laufend ab dem naechsten Spieltag, alt-sofort sofort", () => {
    const gs = stempleGeldverleiherNeuesSpiel(spielstand());
    process.env.OLY_GELDVERLEIHER = "alt";
    expect(geldverleiherAktivFuer(stempleGeldverleiherNeuesSpiel(spielstand()))).toBe(false);
    const mitRueckweg = stempleGeldverleiher({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(geldverleiherFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(geldverleiherFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_GELDVERLEIHER = "alt-sofort";
    expect(geldverleiherAktivFuer(gs)).toBe(false);
  });

});
