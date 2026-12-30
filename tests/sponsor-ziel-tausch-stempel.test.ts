import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sponsorZielTauschFuer, sponsorZielTauschSchalter, stempleSponsorZielTausch, stempleSponsorZielTauschNeuesSpiel } from "@/lib/resolve/sponsor-ziel-tausch";

const ENV = ["OLY_SPONSOR_ZIEL_TAUSCH", "NEXT_PUBLIC_OLY_SPONSOR_ZIEL_TAUSCH"] as const;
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

describe("sponsor-ziel-tausch: Stempel und Rueckweg", () => {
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
    expect(sponsorZielTauschSchalter()).toBe("neu");
    process.env.OLY_SPONSOR_ZIEL_TAUSCH = "alt";
    expect(sponsorZielTauschSchalter()).toBe("alt");
    process.env.OLY_SPONSOR_ZIEL_TAUSCH = "irgendwas";
    expect(sponsorZielTauschSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleSponsorZielTauschNeuesSpiel(spielstand());
    expect(gs.seasonState.sponsorZielTausch).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSponsorZielTausch(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Marke bleibt unveraendert und rechnet alt", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleSponsorZielTausch(gs)).toBe(gs);
    expect(sponsorZielTauschFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSponsorZielTauschNeuesSpiel(spielstand());
    process.env.OLY_SPONSOR_ZIEL_TAUSCH = "alt";
    const mitRueckweg = stempleSponsorZielTausch({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(sponsorZielTauschFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(sponsorZielTauschFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
