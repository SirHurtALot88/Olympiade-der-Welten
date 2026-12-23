import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ordneNachGebuchterLeistung,
  platzLeistungFuer,
  platzLeistungSchalter,
  stemplePlatzLeistung,
  stemplePlatzLeistungNeuesSpiel,
} from "@/lib/resolve/platz-leistung";

const ENV = ["OLY_PLATZ_LEISTUNG", "NEXT_PUBLIC_OLY_PLATZ_LEISTUNG"] as const;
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

describe("platz-leistung: Stempel und Rueckweg", () => {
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
    expect(platzLeistungSchalter()).toBe("neu");
    process.env.OLY_PLATZ_LEISTUNG = "alt";
    expect(platzLeistungSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stemplePlatzLeistungNeuesSpiel(spielstand());
    expect(gs.seasonState.platzLeistung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stemplePlatzLeistungNeuesSpiel(gs)).toBe(gs);
    expect(platzLeistungFuer(gs, "md-1")).toBe("neu");
  });

  it("laufender Spielstand bleibt alt, auch beim Laden und in der naechsten Saison", () => {
    const geladen = stemplePlatzLeistung(spielstand(["md-1"]));
    expect(platzLeistungFuer(geladen, "md-2")).toBe("alt");
    const naechste = stemplePlatzLeistung({
      ...(geladen as object),
      season: { id: "season-2", matchdayIds: ["md-1"] },
      seasonState: { ...(geladen as { seasonState: object }).seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(platzLeistungFuer(naechste, "md-1")).toBe("alt");
  });

  it("neues Spiel behaelt die Regel in der naechsten Saison", () => {
    const gs = stemplePlatzLeistungNeuesSpiel(spielstand());
    const naechste = stemplePlatzLeistung({
      ...(gs as object),
      season: { id: "season-2", matchdayIds: ["md-1"] },
      seasonState: { ...(gs as { seasonState: object }).seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(platzLeistungFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stemplePlatzLeistungNeuesSpiel(spielstand());
    process.env.OLY_PLATZ_LEISTUNG = "alt";
    const mitRueckweg = stemplePlatzLeistung({
      ...(gs as object),
      seasonState: { ...(gs as { seasonState: object }).seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] },
    } as never);
    expect(platzLeistungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(platzLeistungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});

describe("platz-leistung: Reihenfolge", () => {
  const zeile = (playerId: string, pointsAwarded: number | null, finalPlayerScore: number) => ({ playerId, pointsAwarded, finalPlayerScore });
  const ids = (z: { playerId: string }[]) => z.map((e) => e.playerId);

  it("gebuchte PP schlagen die Wertung vor der Simulation; ohne PP ganz hinten", () => {
    expect(ids(ordneNachGebuchterLeistung([zeile("stark", 1.2, 99), zeile("ohne", null, 80), zeile("gut", 5.4, 40)]))).toEqual(["gut", "stark", "ohne"]);
  });

  it("Gleichstand: erst der ungerundete Arena-Wert, dann die Wertung davor, dann die Kennung", () => {
    const zeilen = [zeile("d", 0, 10), zeile("c", 0, 10), zeile("b", 0, 30), zeile("a", 3, 1), zeile("e", 3, 90)];
    expect(ids(ordneNachGebuchterLeistung(zeilen, new Map([["a", 7.004], ["e", 7.001]])))).toEqual(["a", "e", "b", "c", "d"]);
  });
});
