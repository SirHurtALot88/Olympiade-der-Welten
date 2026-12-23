import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { moralLeistungAktivFuer, stempleMoralLeistung, stempleMoralLeistungNeuesSpiel } from "@/lib/resolve/moral-leistung";

const ENV = ["OLY_MORAL_LEISTUNG", "NEXT_PUBLIC_OLY_MORAL_LEISTUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("moral-leistung: Stempel und Rueckweg", () => {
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

  it("laufender Spielstand bleibt alt, auch beim Laden", () => {
    const gs = stempleMoralLeistung(spielstand(["md-1"]));
    expect(moralLeistungAktivFuer(gs)).toBe(false);
    expect(moralLeistungAktivFuer(stempleMoralLeistung(gs), "md-2")).toBe(false);
  });

  it("neues Spiel ist neu und bleibt es beim Laden", () => {
    const gs = stempleMoralLeistungNeuesSpiel(spielstand());
    expect(moralLeistungAktivFuer(gs)).toBe(true);
    expect(stempleMoralLeistung(gs)).toBe(gs);
  });

  it("Rueckweg wirkt ab dem naechsten Spieltag, Notbremse sofort", () => {
    const gs = stempleMoralLeistungNeuesSpiel(spielstand()) as unknown as { seasonState: Record<string, unknown> };
    process.env.OLY_MORAL_LEISTUNG = "alt";
    const danach = stempleMoralLeistung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(moralLeistungAktivFuer(danach, "md-1")).toBe(true);
    expect(moralLeistungAktivFuer(danach, "md-2")).toBe(false);
    process.env.OLY_MORAL_LEISTUNG = "alt-sofort";
    expect(moralLeistungAktivFuer(danach, "md-1")).toBe(false);
  });
});
