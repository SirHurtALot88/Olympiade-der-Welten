import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lageAusgleichAktivFuer, lageAusgleichFuer, lageAusgleichSchalter, stempleLageAusgleich, stempleLageAusgleichNeuesSpiel } from "@/lib/resolve/lage-ausgleich";

const ENV = ["OLY_LAGE_AUSGLEICH", "NEXT_PUBLIC_OLY_LAGE_AUSGLEICH"] as const;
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

describe("lage-ausgleich: Stempel und Rueckweg", () => {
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
    expect(lageAusgleichSchalter()).toBe("neu");
    process.env.OLY_LAGE_AUSGLEICH = "alt";
    expect(lageAusgleichSchalter()).toBe("alt");
    process.env.OLY_LAGE_AUSGLEICH = "irgendwas";
    expect(lageAusgleichSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleLageAusgleichNeuesSpiel(spielstand());
    expect(gs.seasonState.lageAusgleich).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleLageAusgleich(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Marke bleibt unveraendert und rechnet alt", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleLageAusgleich(gs)).toBe(gs);
    expect(lageAusgleichFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleLageAusgleichNeuesSpiel(spielstand());
    process.env.OLY_LAGE_AUSGLEICH = "alt";
    const mitRueckweg = stempleLageAusgleich({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(lageAusgleichFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(lageAusgleichFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse aus-sofort wirkt sofort", () => {
    const gs = stempleLageAusgleichNeuesSpiel(spielstand());
    expect(lageAusgleichAktivFuer(gs)).toBe(true);
    process.env.OLY_LAGE_AUSGLEICH = "aus-sofort";
    expect(lageAusgleichAktivFuer(gs)).toBe(false);
  });
});
