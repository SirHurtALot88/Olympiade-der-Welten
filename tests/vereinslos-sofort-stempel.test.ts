import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  stempleVereinslosSofort,
  stempleVereinslosSofortNeuesSpiel,
  vereinslosSofortAktivFuer,
  vereinslosSofortFuer,
  vereinslosSofortSchalter,
} from "@/lib/resolve/vereinslos-sofort";

const ENV = ["OLY_VEREINSLOS_SOFORT", "NEXT_PUBLIC_OLY_VEREINSLOS_SOFORT"] as const;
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

describe("vereinslos-sofort: Stempel und Rueckweg", () => {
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
    expect(vereinslosSofortSchalter()).toBe("neu");
    process.env.OLY_VEREINSLOS_SOFORT = "alt";
    expect(vereinslosSofortSchalter()).toBe("alt");
    process.env.OLY_VEREINSLOS_SOFORT = "irgendwas";
    expect(vereinslosSofortSchalter()).toBe("neu");
  });

  it("neues Spiel stempelt neu ab Saisonbeginn, idempotent", () => {
    const gs = stempleVereinslosSofortNeuesSpiel(spielstand());
    expect(gs.seasonState.vereinslosSofort).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVereinslosSofortNeuesSpiel(gs)).toBe(gs);
    expect(vereinslosSofortAktivFuer(gs)).toBe(true);
  });

  it("ein laufender Spielstand bleibt alt, auch nach Laden und Saisonwechsel", () => {
    const gs = stempleVereinslosSofort(spielstand(["md-1"]));
    expect(vereinslosSofortFuer(gs, "md-2")).toBe("alt");
    expect(vereinslosSofortAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; alt-sofort sofort", () => {
    const gs = stempleVereinslosSofortNeuesSpiel(spielstand());
    process.env.OLY_VEREINSLOS_SOFORT = "alt";
    const mitRueckweg = stempleVereinslosSofort({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vereinslosSofortFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vereinslosSofortFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_VEREINSLOS_SOFORT = "alt-sofort";
    expect(vereinslosSofortAktivFuer(gs)).toBe(false);
  });
});
