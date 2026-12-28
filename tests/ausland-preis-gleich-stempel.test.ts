import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandPreisGleichFuer, auslandPreisGleichSchalter, stempleAuslandPreisGleich } from "@/lib/resolve/ausland-preis-gleich";

const ENV = ["OLY_AUSLAND_PREIS_GLEICH", "NEXT_PUBLIC_OLY_AUSLAND_PREIS_GLEICH"] as const;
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

describe("ausland-preis-gleich: Stempel und Rueckweg", () => {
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
    expect(auslandPreisGleichSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_PREIS_GLEICH = "alt";
    expect(auslandPreisGleichSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_PREIS_GLEICH = "irgendwas";
    expect(auslandPreisGleichSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandPreisGleich(spielstand());
    expect(gs.seasonState.auslandPreisGleich).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAuslandPreisGleich(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt bis zum Saisonwechsel alt, die neue Saison ist neu", () => {
    const gs = stempleAuslandPreisGleich(spielstand(["md-1"]));
    expect(auslandPreisGleichFuer(gs, "md-1")).toBe("alt");
    expect(auslandPreisGleichFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleAuslandPreisGleich({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(auslandPreisGleichFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandPreisGleich(spielstand());
    process.env.OLY_AUSLAND_PREIS_GLEICH = "alt";
    const mitRueckweg = stempleAuslandPreisGleich({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandPreisGleichFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandPreisGleichFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
