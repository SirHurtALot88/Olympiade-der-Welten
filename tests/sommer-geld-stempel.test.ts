import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { sommerGeldAktivFuer, sommerGeldFuer, sommerGeldSchalter, stempleSommerGeld, stempleSommerGeldNeuesSpiel } from "@/lib/resolve/sommer-geld";

const ENV = ["OLY_SOMMER_GELD", "NEXT_PUBLIC_OLY_SOMMER_GELD"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(seasonId = "season-1", gewertet: string[] = []): GameState {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId, matchdayResults: gewertet.map((matchdayId) => ({ seasonId, matchdayId })) },
  } as unknown as GameState;
}

describe("sommerGeld: Stempel und Rueckweg", () => {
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
    expect(sommerGeldSchalter()).toBe("neu");
    process.env.OLY_SOMMER_GELD = "alt";
    expect(sommerGeldSchalter()).toBe("alt");
  });

  it("nur neue Spiele: ein laufender Spielstand wird beim Laden nie neu", () => {
    const geladen = stempleSommerGeld(spielstand("season-2"));
    expect(sommerGeldAktivFuer(geladen)).toBe(false);
  });

  it("neues Spiel: ab Saison 1, bleibt ueber den Saisonwechsel, idempotent", () => {
    const gs = stempleSommerGeldNeuesSpiel(spielstand());
    expect(sommerGeldAktivFuer(gs)).toBe(true);
    expect(stempleSommerGeld(gs)).toBe(gs);
    const folge = stempleSommerGeld({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(sommerGeldAktivFuer(folge)).toBe(true);
  });

  it("Rueckweg: alt ab dem naechsten gewerteten Spieltag, Notbremse sofort", () => {
    const gs = stempleSommerGeldNeuesSpiel(spielstand());
    process.env.OLY_SOMMER_GELD = "alt";
    const zurueck = stempleSommerGeld({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(sommerGeldFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_SOMMER_GELD = "alt-sofort";
    expect(sommerGeldAktivFuer(gs)).toBe(false);
  });
});
