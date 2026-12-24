import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { gebaeudeStapelPct, gebaeudeWerteAktivFuer, gebaeudeWerteFuer, gebaeudeWerteSchalter, stempleGebaeudeWerte, stempleGebaeudeWerteNeuesSpiel } from "@/lib/resolve/gebaeude-werte";

const ENV = ["OLY_GEBAEUDE_WERTE", "NEXT_PUBLIC_OLY_GEBAEUDE_WERTE"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(saison = "season-1", gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: saison, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: saison, matchdayResults: gewertet.map((matchdayId) => ({ seasonId: saison, matchdayId })) },
  } as never as { seasonState: Record<string, unknown>; season: { id: string; matchdayIds: string[] } } & never;
}

function naechsteSaison(gs: any, saison: string) {
  return { ...gs, season: { ...gs.season, id: saison }, seasonState: { ...gs.seasonState, seasonId: saison, matchdayResults: [] } };
}

describe("gebaeude-werte: Stempel und Rueckweg", () => {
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
    expect(gebaeudeWerteSchalter()).toBe("neu");
    process.env.OLY_GEBAEUDE_WERTE = "alt";
    expect(gebaeudeWerteSchalter()).toBe("alt");
  });

  it("neues Spiel: ab Saison 1 neu, idempotent", () => {
    const gs = stempleGebaeudeWerteNeuesSpiel(spielstand()) as any;
    expect(gs.seasonState.gebaeudeWerte).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleGebaeudeWerte(gs)).toBe(gs);
    expect(gebaeudeWerteAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand ohne Stempel bleibt die ganze Saison alt, auch ohne gewerteten Spieltag", () => {
    for (const gewertet of [[], ["md-1"]]) {
      const gs = stempleGebaeudeWerte(spielstand("season-1", gewertet)) as any;
      expect(gebaeudeWerteFuer(gs, "md-1")).toBe("alt");
      expect(gebaeudeWerteFuer(gs, "md-3")).toBe("alt");
      // Ein zweites Laden darf nicht auf neu kippen.
      expect(gebaeudeWerteFuer(stempleGebaeudeWerte(gs), "md-2")).toBe("alt");
    }
    expect(gebaeudeWerteAktivFuer(spielstand())).toBe(false);
  });

  it("ab dem naechsten Saisonwechsel gilt die neue Regel, auch schon vor dem Stempeln", () => {
    const alt = stempleGebaeudeWerte(spielstand("season-1", ["md-1"]));
    const danach = naechsteSaison(alt, "season-2");
    expect(gebaeudeWerteFuer(danach)).toBe("neu");
    expect((stempleGebaeudeWerte(danach) as any).seasonState.gebaeudeWerte).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] });
  });

  it("Rueckweg: alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleGebaeudeWerteNeuesSpiel(spielstand()) as any;
    process.env.OLY_GEBAEUDE_WERTE = "alt";
    const gebucht = { ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } };
    const zurueck = stempleGebaeudeWerte(gebucht) as any;
    expect(gebaeudeWerteFuer(zurueck, "md-1")).toBe("neu");
    expect(gebaeudeWerteFuer(zurueck, "md-2")).toBe("alt");
    // Saisonwechsel mit Rueckweg bleibt alt.
    expect(gebaeudeWerteFuer(stempleGebaeudeWerte(naechsteSaison(zurueck, "season-2")))).toBe("alt");
  });

  it("Notbremse alt-sofort wirkt ohne Stempelaenderung", () => {
    const gs = stempleGebaeudeWerteNeuesSpiel(spielstand()) as any;
    process.env.OLY_GEBAEUDE_WERTE = "alt-sofort";
    expect(gebaeudeWerteAktivFuer(gs)).toBe(false);
  });

  it("Stapelbremse: ein Gebaeude zaehlt ganz, jedes weitere nur zum Teil", () => {
    expect(gebaeudeStapelPct([70, 0, 0])).toBe(70);
    expect(gebaeudeStapelPct([])).toBe(0);
    expect(gebaeudeStapelPct([70, 100, 190])).toBeCloseTo(190 + 0.2 * 170);
  });
});
