import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { abbauBremseFuer, abbauBremseSchalter, stempleAbbauBremse } from "@/lib/resolve/abbau-bremse";

const ENV = ["OLY_ABBAU_BREMSE", "NEXT_PUBLIC_OLY_ABBAU_BREMSE"] as const;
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

describe("abbau-bremse: Stempel und Rueckweg", () => {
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
    expect(abbauBremseSchalter()).toBe("neu");
    process.env.OLY_ABBAU_BREMSE = "alt";
    expect(abbauBremseSchalter()).toBe("alt");
    process.env.OLY_ABBAU_BREMSE = "irgendwas";
    expect(abbauBremseSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAbbauBremse(spielstand());
    expect(gs.seasonState.abbauBremse).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAbbauBremse(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt", () => {
    const gs = stempleAbbauBremse(spielstand(["md-1"]));
    expect(abbauBremseFuer(gs, "md-1")).toBe("alt");
    expect(abbauBremseFuer(gs, "md-2")).toBe("alt");
    expect(abbauBremseFuer(gs, "md-3")).toBe("alt");
    expect(stempleAbbauBremse(gs)).toBe(gs);
  });

  it("Saisonwechsel: die neue Saison bekommt die neue Grenze", () => {
    const alt = stempleAbbauBremse(spielstand(["md-1"]));
    const naechste = stempleAbbauBremse({
      ...alt,
      season: { id: "season-2", matchdayIds: ["md-1", "md-2", "md-3"] },
      seasonState: { ...alt.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(abbauBremseFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAbbauBremse(spielstand());
    process.env.OLY_ABBAU_BREMSE = "alt";
    const mitRueckweg = stempleAbbauBremse({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(abbauBremseFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(abbauBremseFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: die Regel gilt nicht (Stempel alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(abbauBremseFuer(stempleAbbauBremse(gs), "md-1")).toBe("alt");
  });
});
