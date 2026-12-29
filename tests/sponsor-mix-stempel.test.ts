import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SPONSOR_MIX, sponsorMixAktivFuer, sponsorMixSchalter, stempleSponsorMix, stempleSponsorMixNeuesSpiel } from "@/lib/resolve/sponsor-mix";
import { vertragsformZahlen } from "@/lib/sponsors/sponsor-vertragsform-modell";

const ENV = ["OLY_SPONSOR_MIX", "NEXT_PUBLIC_OLY_SPONSOR_MIX"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never;
}

describe("sponsor-mix: Stempel und Aufteilung", () => {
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

  it("Schalter: leer = neu, alt = alt", () => {
    expect(sponsorMixSchalter()).toBe("neu");
    process.env.OLY_SPONSOR_MIX = "alt";
    expect(sponsorMixSchalter()).toBe("alt");
  });

  it("nur neue Spiele", () => {
    expect(sponsorMixAktivFuer(stempleSponsorMix(spielstand()))).toBe(false);
    expect(sponsorMixAktivFuer(stempleSponsorMix(stempleSponsorMixNeuesSpiel(spielstand())))).toBe(true);
  });

  it("Zielanteil: bei Ausgewogen ein Zehntel des Basiswerts, unabhaengig von den Sternen; Summe bleibt der Sponsorwert", () => {
    for (const sterne of [2, 3, 5] as const) {
      const z = vertragsformZahlen(20, sterne, "ausgewogen", true);
      expect(z.bonusMax * 0.6).toBeCloseTo(20 * SPONSOR_MIX.zielAnteil);
      expect(z.fest + z.bonusMax * 0.6).toBeCloseTo(z.erwartung);
    }
    const spanne = vertragsformZahlen(20, 5, "ausgewogen", true).erwartung - vertragsformZahlen(20, 1, "sicher", true).erwartung;
    expect(spanne).toBeLessThan(4);
  });
});
