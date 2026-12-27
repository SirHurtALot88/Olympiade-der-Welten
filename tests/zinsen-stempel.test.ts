import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleZinsen, stempleZinsenNeuesSpiel, zinsenAktivFuer, zinsenFuer, zinsenSchalter } from "@/lib/resolve/zinsen";

const ENV = ["OLY_ZINSEN", "NEXT_PUBLIC_OLY_ZINSEN"] as const;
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

describe("zinsen: Stempel und Rueckweg", () => {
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
    expect(zinsenSchalter()).toBe("neu");
    process.env.OLY_ZINSEN = "alt";
    expect(zinsenSchalter()).toBe("alt");
  });

  it("neues Spiel: gestempelt, Regel gilt ab Saisonbeginn, idempotent", () => {
    const gs = stempleZinsenNeuesSpiel(spielstand());
    expect(gs.seasonState.zinsen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(zinsenAktivFuer(gs, "md-1")).toBe(true);
    expect(stempleZinsenNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand: Laden und Saisonwechsel schalten die Regel nie ein", () => {
    const gs = stempleZinsen(spielstand(["md-1"]));
    expect(zinsenFuer(gs, "md-2")).toBe("alt");
    expect(zinsenAktivFuer(gs, "md-2")).toBe(false);
    expect(zinsenAktivFuer(spielstand(), "md-1")).toBe(false);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleZinsenNeuesSpiel(spielstand());
    process.env.OLY_ZINSEN = "alt";
    const mitRueckweg = stempleZinsen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(zinsenFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(zinsenFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse alt-sofort wirkt sofort", () => {
    const gs = stempleZinsenNeuesSpiel(spielstand());
    process.env.OLY_ZINSEN = "alt-sofort";
    expect(zinsenAktivFuer(gs, "md-1")).toBe(false);
  });
});
