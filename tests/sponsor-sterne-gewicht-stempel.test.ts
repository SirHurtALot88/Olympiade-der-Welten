import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stempleSponsorMix, stempleSponsorMixNeuesSpiel } from "@/lib/resolve/sponsor-mix";
import { sponsorSternGewichtFuer, stempleSponsorSterneGewicht, stempleSponsorSterneGewichtNeuesSpiel } from "@/lib/resolve/sponsor-sterne-gewicht";
import { vertragsformZahlen } from "@/lib/sponsors/sponsor-vertragsform-modell";

const ENV = ["OLY_SPONSOR_STERNE_GEWICHT", "NEXT_PUBLIC_OLY_SPONSOR_STERNE_GEWICHT", "OLY_SPONSOR_MIX", "NEXT_PUBLIC_OLY_SPONSOR_MIX"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never;
}

/** Sponsorwert bei Basiswert 22 C unter `sponsorMix`, auf eine Stelle. */
function wert(gs: never, sterne: 1 | 5): number {
  return Math.round(vertragsformZahlen(22, sterne, "ausgewogen", true, undefined, sponsorSternGewichtFuer(gs)).wert * 10) / 10;
}

const neuesSpiel = () => stempleSponsorSterneGewichtNeuesSpiel(stempleSponsorMixNeuesSpiel(spielstand()));
const altStand = () => stempleSponsorSterneGewicht(stempleSponsorMix(spielstand()));

describe("sponsorSterneGewicht: die Sterne zaehlen wieder mehr", () => {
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

  it("neues Spiel: 1 Stern 17,2 / 5 Sterne 28,1, auch nach dem Laden", () => {
    const gs = stempleSponsorSterneGewicht(neuesSpiel());
    expect(wert(gs, 1)).toBe(17.2);
    expect(wert(gs, 5)).toBe(28.1);
  });

  it("alter Stand: wie bisher 20,2 / 24,2", () => {
    const gs = altStand();
    expect(wert(gs, 1)).toBe(20.2);
    expect(wert(gs, 5)).toBe(24.2);
  });

  it("Rueckweg =alt und Notbremse alt-sofort: wie bisher", () => {
    const laufend = neuesSpiel();
    process.env.OLY_SPONSOR_STERNE_GEWICHT = "alt-sofort";
    expect(wert(laufend, 5)).toBe(24.2);
    process.env.OLY_SPONSOR_STERNE_GEWICHT = "alt";
    const gs = neuesSpiel();
    expect(wert(gs, 1)).toBe(20.2);
    expect(wert(gs, 5)).toBe(24.2);
  });
});
