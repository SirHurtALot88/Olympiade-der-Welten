import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { schattenBremseFuer, schattenBremseSchalter, stempleSchattenBremse } from "@/lib/resolve/schatten-bremse";

const ENV = ["OLY_SCHATTEN_BREMSE", "NEXT_PUBLIC_OLY_SCHATTEN_BREMSE"] as const;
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

describe("schatten-bremse: Stempel und Rueckweg", () => {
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
    expect(schattenBremseSchalter()).toBe("neu");
    process.env.OLY_SCHATTEN_BREMSE = "alt";
    expect(schattenBremseSchalter()).toBe("alt");
    process.env.OLY_SCHATTEN_BREMSE = "irgendwas";
    expect(schattenBremseSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSchattenBremse(spielstand());
    expect(gs.seasonState.schattenBremse).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSchattenBremse(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleSchattenBremse(spielstand(["md-1"]));
    expect(schattenBremseFuer(gs, "md-1")).toBe("alt");
    expect(schattenBremseFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleSchattenBremse({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(schattenBremseFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSchattenBremse(spielstand());
    process.env.OLY_SCHATTEN_BREMSE = "alt";
    const mitRueckweg = stempleSchattenBremse({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(schattenBremseFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(schattenBremseFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(schattenBremseFuer(stempleSchattenBremse(gs), "md-1")).toBe("alt");
  });
});
