import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { leistungJeSpielFuer, leistungJeSpielSchalter, stempleLeistungJeSpiel } from "@/lib/resolve/leistung-je-spiel";

const ENV = ["OLY_LEISTUNG_JE_SPIEL", "NEXT_PUBLIC_OLY_LEISTUNG_JE_SPIEL"] as const;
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

describe("leistung-je-spiel: Stempel und Rueckweg", () => {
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
    expect(leistungJeSpielSchalter()).toBe("neu");
    process.env.OLY_LEISTUNG_JE_SPIEL = "alt";
    expect(leistungJeSpielSchalter()).toBe("alt");
    process.env.OLY_LEISTUNG_JE_SPIEL = "irgendwas";
    expect(leistungJeSpielSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleLeistungJeSpiel(spielstand());
    expect(gs.seasonState.leistungJeSpiel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleLeistungJeSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleLeistungJeSpiel(spielstand(["md-1"]));
    expect(leistungJeSpielFuer(gs, "md-1")).toBe("alt");
    expect(leistungJeSpielFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleLeistungJeSpiel(spielstand());
    process.env.OLY_LEISTUNG_JE_SPIEL = "alt";
    const mitRueckweg = stempleLeistungJeSpiel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(leistungJeSpielFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(leistungJeSpielFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
