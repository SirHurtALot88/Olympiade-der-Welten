import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gehaltskurveFaktorFuer, lohnKlassenRelativFuer } from "@/lib/contracts/gehaltskurve";
import { stempleGeldRestNeuesSpiel, stempleGeldRestSaisonwechsel, stempleGeldRest } from "@/lib/resolve/geld-rest";
import {
  lohnWachstumFaktorFuer,
  lohnWachstumFuer,
  lohnWachstumSchalter,
  stempleLohnWachstum,
  stempleLohnWachstumNeuesSpiel,
  stempleLohnWachstumSaisonwechsel,
} from "@/lib/resolve/lohn-wachstum";

const ENV = ["OLY_LOHN_WACHSTUM", "NEXT_PUBLIC_OLY_LOHN_WACHSTUM", "OLY_GELD_REST", "NEXT_PUBLIC_OLY_GELD_REST"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(saison = 1, gewertet: string[] = []): GameState {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: id, matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })) },
    players: [{ id: "p1", marketValue: 20 }],
  } as unknown as GameState;
}

const neuesSpiel = (saison = 1) => stempleLohnWachstumNeuesSpiel(stempleGeldRestNeuesSpiel(spielstand(saison)));

/** Wie der Saisonwechsel im Spiel: gleiche seasonState-Felder, neue Saison-Kennung, beide Stempel. */
function wechsel(gs: GameState, saison: number): GameState {
  const id = `season-${saison}`;
  const naechste = { ...gs, season: { ...gs.season, id }, seasonState: { ...gs.seasonState, seasonId: id, matchdayResults: [] } } as GameState;
  return stempleLohnWachstumSaisonwechsel(stempleGeldRestSaisonwechsel(naechste));
}

describe("lohn-wachstum: Stempel, Hoehe und Rueckweg", () => {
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
    expect(lohnWachstumSchalter()).toBe("neu");
    process.env.OLY_LOHN_WACHSTUM = "aus";
    expect(lohnWachstumSchalter()).toBe("alt");
  });

  it("neues Spiel: Saison 1 Lohnhoehe 1, je Saison +1,5 %", () => {
    let gs = neuesSpiel();
    expect(lohnWachstumFuer(gs)).toBe("neu");
    expect(lohnWachstumFaktorFuer(gs)).toBe(1);
    gs = wechsel(gs, 2);
    expect(lohnWachstumFaktorFuer(gs)).toBeCloseTo(1.015, 10);
    gs = wechsel(gs, 5);
    expect(lohnWachstumFaktorFuer(gs)).toBeCloseTo(1.015 ** 4, 10);
  });

  it("laufendes Spiel ohne Stempel: die laufende Saison bleibt, ab dem Saisonwechsel +1,5 %", () => {
    const geladen = stempleLohnWachstum(stempleGeldRest(spielstand(1, ["md-1"])));
    expect(lohnWachstumFuer(geladen)).toBe("alt");
    expect(lohnWachstumFaktorFuer(geladen)).toBe(1);
    expect(gehaltskurveFaktorFuer(geladen, geladen.players[0])).toBe(1);
    const s2 = wechsel(geladen, 2);
    expect(lohnWachstumFaktorFuer(s2)).toBeCloseTo(1.015, 10);
    // Derselbe Weg beim Laden bzw. Spieltag (Stempel einer frueheren Saison).
    const s2laden = stempleLohnWachstum(stempleGeldRest({ ...s2, seasonState: { ...s2.seasonState, lohnWachstum: geladen.seasonState.lohnWachstum, lohnWachstumBasis: undefined } } as GameState));
    expect(lohnWachstumFaktorFuer(s2laden)).toBeCloseTo(1.015, 10);
  });

  it("neue Vertraege: die eine Gehaltsrechnung und die Auslandsklubs tragen die Hoehe", () => {
    const s3 = wechsel(wechsel(neuesSpiel(), 2), 3);
    expect(gehaltskurveFaktorFuer(s3, s3.players[0])).toBeCloseTo(1.015 ** 2, 10);
    expect(lohnKlassenRelativFuer(s3)!(20, "BRU")).toBeCloseTo(1.015 ** 2, 10);
  });

  it("ohne Geldregel kein Wachstum (sonst stiegen Gehaelter ohne Einnahmen)", () => {
    process.env.OLY_GELD_REST = "alt";
    const s2 = wechsel(neuesSpiel(), 2);
    expect(lohnWachstumFuer(s2)).toBe("alt");
    expect(lohnWachstumFaktorFuer(s2)).toBe(1);
  });

  it("Rueckweg: alt wirkt ab dem naechsten gewerteten Spieltag, die Notbremse sofort", () => {
    const s2 = wechsel(neuesSpiel(), 2);
    process.env.OLY_LOHN_WACHSTUM = "alt";
    const zurueck = stempleLohnWachstum({ ...s2, seasonState: { ...s2.seasonState, matchdayResults: [{ seasonId: "season-2", matchdayId: "md-1" }] } } as GameState);
    expect(lohnWachstumFuer(zurueck, "md-1")).toBe("neu");
    expect(lohnWachstumFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_LOHN_WACHSTUM = "alt-sofort";
    expect(lohnWachstumFaktorFuer(s2)).toBe(1);
  });
});
