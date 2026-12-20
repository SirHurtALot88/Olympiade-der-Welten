import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tdmRollenAufstellungFuer, tdmRollenAufstellungSchalter, tdmRollenAufstellungUmschlag, stempleTdmRollenAufstellung } from "@/lib/resolve/tdm-rollen-aufstellung";

const ENV = ["OLY_TDM_ROLLEN", "NEXT_PUBLIC_OLY_TDM_ROLLEN"] as const;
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

describe("tdm-rollen-aufstellung (T2): Stempel und Rueckweg", () => {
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

  it("Schalter: leer = alt (Standard bis zur Freigabe), neu/an = neu, Notbremse = alt", () => {
    expect(tdmRollenAufstellungSchalter()).toBe("alt");
    process.env.OLY_TDM_ROLLEN = "neu";
    expect(tdmRollenAufstellungSchalter()).toBe("neu");
    process.env.OLY_TDM_ROLLEN = "aus-sofort";
    expect(tdmRollenAufstellungSchalter()).toBe("alt");
  });

  it("Standard: alt, auch fuer ein neues Spiel; der Umschlag bleibt leer (Motor rechnet wie vorher)", () => {
    const gs = stempleTdmRollenAufstellung(spielstand());
    expect(gs.seasonState.tdmRollenAufstellung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleTdmRollenAufstellung(gs)).toBe(gs);
    expect(tdmRollenAufstellungUmschlag(gs, "md-1")).toEqual({});
  });

  it("neu: neues Spiel ab Saisonbeginn, Umschlag traegt tdmRollen=an", () => {
    process.env.OLY_TDM_ROLLEN = "neu";
    const gs = stempleTdmRollenAufstellung(spielstand());
    expect(tdmRollenAufstellungFuer(gs, "md-1")).toBe("neu");
    expect(tdmRollenAufstellungUmschlag(gs, "md-1")).toMatchObject({ tdmRollen: "an" });
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt (neue Regel erst ab Saisonwechsel)", () => {
    const gs = stempleTdmRollenAufstellung(spielstand(["md-1"]));
    expect(tdmRollenAufstellungFuer(gs, "md-1")).toBe("alt");
    process.env.OLY_TDM_ROLLEN = "neu";
    const spaeter = stempleTdmRollenAufstellung({ ...gs, seasonState: { ...gs.seasonState, tdmRollenAufstellung: null } } as never);
    expect(tdmRollenAufstellungFuer(spaeter, "md-1")).toBe("alt");
  });

  it("Rueckweg: Notbremse wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_TDM_ROLLEN = "neu";
    const gs = stempleTdmRollenAufstellung(spielstand());
    process.env.OLY_TDM_ROLLEN = "aus-sofort";
    const mitRueckweg = stempleTdmRollenAufstellung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(tdmRollenAufstellungFuer(mitRueckweg, "md-3")).toBe("alt");
    expect(tdmRollenAufstellungUmschlag(mitRueckweg, "md-3")).toEqual({});
  });
});
