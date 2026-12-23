import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mitSpannenSaat, spannenSaatFuer, spannenSaatSchalter, spielSpannenSaat, stempleSpannenSaat, stempleSpannenSaatNeuesSpiel } from "@/lib/resolve/spannen-saat";

const ENV = ["OLY_SPANNEN_SAAT", "NEXT_PUBLIC_OLY_SPANNEN_SAAT"] as const;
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

describe("spannen-saat: Stempel, Saat und Rueckweg", () => {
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
    expect(spannenSaatSchalter()).toBe("neu");
    process.env.OLY_SPANNEN_SAAT = "alt";
    expect(spannenSaatSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel mit Saat, bleibt fest (auch beim Laden und in der Folgesaison)", () => {
    const gs = stempleSpannenSaatNeuesSpiel(spielstand(), "new-game-1-abc");
    const saat = spielSpannenSaat(gs);
    expect(typeof saat).toBe("number");
    expect(mitSpannenSaat(gs, "W-D")).toBe(`${saat}~W-D`);
    expect(stempleSpannenSaatNeuesSpiel(gs, "new-game-2-def")).toBe(gs);
    expect(stempleSpannenSaat(gs)).toBe(gs);
    const folgesaison = stempleSpannenSaat({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(spielSpannenSaat(folgesaison)).toBe(saat);
  });

  it("verschiedene neue Spiele bekommen verschiedene Saaten", () => {
    const saaten = new Set(Array.from({ length: 20 }, (_, i) => spielSpannenSaat(stempleSpannenSaatNeuesSpiel(spielstand(), `new-game-${1700000000000 + i}-x`))));
    expect(saaten.size).toBeGreaterThan(18);
  });

  it("laufender Spielstand bleibt ohne Saat, der Schluessel bleibt unveraendert", () => {
    const gs = stempleSpannenSaat(spielstand(["md-1"]));
    expect(spannenSaatFuer(gs, "md-2")).toBe("alt");
    expect(spielSpannenSaat(gs)).toBeNull();
    expect(mitSpannenSaat(gs, "W-D")).toBe("W-D");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag", () => {
    const gs = stempleSpannenSaatNeuesSpiel(spielstand(), "new-game-1-abc");
    process.env.OLY_SPANNEN_SAAT = "alt";
    const mitRueckweg = stempleSpannenSaat({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(spannenSaatFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(spannenSaatFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Rueckweg beim Anlegen: kein Stempel mit Saat", () => {
    process.env.OLY_SPANNEN_SAAT = "alt";
    expect(spielSpannenSaat(stempleSpannenSaatNeuesSpiel(spielstand(), "new-game-1-abc"))).toBeNull();
  });
});
