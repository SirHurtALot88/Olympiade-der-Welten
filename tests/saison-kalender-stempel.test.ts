import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  saisonKalenderFuer,
  saisonKalenderSchalter,
  stempleSaisonKalender,
  stempleSaisonKalenderNeuesSpiel,
} from "@/lib/resolve/saison-kalender";

const ENV = ["OLY_SAISON_KALENDER", "NEXT_PUBLIC_OLY_SAISON_KALENDER"] as const;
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

describe("saison-kalender: Stempel und Rueckweg", () => {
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
    expect(saisonKalenderSchalter()).toBe("neu");
    process.env.OLY_SAISON_KALENDER = "alt";
    expect(saisonKalenderSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSaisonKalenderNeuesSpiel(spielstand());
    expect(gs.seasonState.saisonKalender).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSaisonKalenderNeuesSpiel(gs)).toBe(gs);
    expect(saisonKalenderFuer(gs, "md-1")).toBe("neu");
  });

  it("laufender Spielstand bleibt alt, auch beim Laden und in der naechsten Saison", () => {
    const geladen = stempleSaisonKalender(spielstand(["md-1"]));
    expect(saisonKalenderFuer(geladen, "md-2")).toBe("alt");
    const naechste = stempleSaisonKalender({
      ...(geladen as object),
      season: { id: "season-2", matchdayIds: ["md-1"] },
      seasonState: { ...(geladen as { seasonState: object }).seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(saisonKalenderFuer(naechste, "md-1")).toBe("alt");
  });

  it("neues Spiel behaelt die Regel in der naechsten Saison", () => {
    const gs = stempleSaisonKalenderNeuesSpiel(spielstand());
    const naechste = stempleSaisonKalender({
      ...(gs as object),
      season: { id: "season-2", matchdayIds: ["md-1"] },
      seasonState: { ...(gs as { seasonState: object }).seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(saisonKalenderFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSaisonKalenderNeuesSpiel(spielstand());
    process.env.OLY_SAISON_KALENDER = "alt";
    const mitRueckweg = stempleSaisonKalender({
      ...(gs as object),
      seasonState: { ...(gs as { seasonState: object }).seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] },
    } as never);
    expect(saisonKalenderFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(saisonKalenderFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
