import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleTvLeistung, stempleTvLeistungNeuesSpiel, tvLeistungAktivFuer } from "@/lib/resolve/tv-leistung";
import { LIGAGELD_WERTUNG_GEWICHTE_LEISTUNG, ligageldWertungsZahl } from "@/lib/sponsors/ligageld-modell";

const ENV = ["OLY_TV_LEISTUNG", "NEXT_PUBLIC_OLY_TV_LEISTUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never;
}

describe("tv-leistung", () => {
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

  it("laufende Saison zaehlt so viel wie die vier Vorjahre zusammen", () => {
    // Heute Platz 1, davor viermal Platz 11.
    expect(ligageldWertungsZahl([1, 11, 11, 11, 11])).toBeCloseTo(115 / 15, 9);
    expect(ligageldWertungsZahl([1, 11, 11, 11, 11], LIGAGELD_WERTUNG_GEWICHTE_LEISTUNG)).toBeCloseTo(6, 9);
  });

  it("nur neue Spiele: ein Alt-Stand bleibt auch beim Laden alt", () => {
    expect(tvLeistungAktivFuer(stempleTvLeistung(spielstand()))).toBe(false);
    expect(tvLeistungAktivFuer(stempleTvLeistungNeuesSpiel(spielstand()))).toBe(true);
  });

  it("Rueckweg und Notbremse", () => {
    const gs = stempleTvLeistungNeuesSpiel(spielstand());
    process.env.OLY_TV_LEISTUNG = "alt-sofort";
    expect(tvLeistungAktivFuer(gs)).toBe(false);
  });
});
