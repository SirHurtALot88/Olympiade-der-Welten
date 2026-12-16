import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kampfLeichtFuer, kampfLeichtSchalter, kampfLeichtUmschlag, stempleKampfLeicht } from "@/lib/resolve/kampf-leicht";

const ENV = ["OLY_KAMPF_LEICHT", "NEXT_PUBLIC_OLY_KAMPF_LEICHT"] as const;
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

describe("kampf-leicht: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = alt (Standard bis zur Abnahme), neu/an = neu, Notbremse = alt", () => {
    expect(kampfLeichtSchalter()).toBe("alt");
    process.env.OLY_KAMPF_LEICHT = "neu";
    expect(kampfLeichtSchalter()).toBe("neu");
    process.env.OLY_KAMPF_LEICHT = "aus-sofort";
    expect(kampfLeichtSchalter()).toBe("alt");
  });

  it("Standard: alt, auch fuer ein neues Spiel; der Umschlag bleibt leer (Motor rechnet wie vorher)", () => {
    const gs = stempleKampfLeicht(spielstand());
    expect(gs.seasonState.kampfLeicht).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleKampfLeicht(gs)).toBe(gs);
    expect(kampfLeichtUmschlag(gs, "md-1")).toEqual({});
  });

  it("neu: neues Spiel ab Saisonbeginn, Umschlag traegt kampfLeicht=an", () => {
    process.env.OLY_KAMPF_LEICHT = "neu";
    const gs = stempleKampfLeicht(spielstand());
    expect(kampfLeichtFuer(gs, "md-1")).toBe("neu");
    expect(kampfLeichtUmschlag(gs, "md-1")).toMatchObject({ kampfLeicht: "an" });
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt (ab Saisonwechsel, wie im Modul dokumentiert)", () => {
    const gs = stempleKampfLeicht(spielstand(["md-1"]));
    expect(kampfLeichtFuer(gs, "md-1")).toBe("alt");
    process.env.OLY_KAMPF_LEICHT = "neu";
    const neu = stempleKampfLeicht({ ...gs, seasonState: { ...gs.seasonState, kampfLeicht: null } } as never);
    expect(kampfLeichtFuer(neu, "md-1")).toBe("alt");
  });

  it("Rueckweg: Notbremse wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_KAMPF_LEICHT = "neu";
    const gs = stempleKampfLeicht(spielstand());
    process.env.OLY_KAMPF_LEICHT = "aus-sofort";
    const mitRueckweg = stempleKampfLeicht({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kampfLeichtFuer(mitRueckweg, "md-3")).toBe("alt");
    expect(kampfLeichtUmschlag(mitRueckweg, "md-3")).toEqual({});
  });
});
