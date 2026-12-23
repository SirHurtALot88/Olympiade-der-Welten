import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiVerkaufLeistungAktivFuer, stempleKiVerkaufLeistung, stempleKiVerkaufLeistungNeuesSpiel } from "@/lib/resolve/ki-verkauf-leistung";

const ENV = ["OLY_KI_VERKAUF_LEISTUNG", "NEXT_PUBLIC_OLY_KI_VERKAUF_LEISTUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("ki-verkauf-leistung: Stempel und Rueckweg", () => {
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
    const gs = stempleKiVerkaufLeistung(spielstand(["md-1"]));
    expect(kiVerkaufLeistungAktivFuer(gs)).toBe(false);
    expect(kiVerkaufLeistungAktivFuer(stempleKiVerkaufLeistung(gs), "md-2")).toBe(false);
  });

  it("neues Spiel ist neu und bleibt es beim Laden", () => {
    const gs = stempleKiVerkaufLeistungNeuesSpiel(spielstand());
    expect(kiVerkaufLeistungAktivFuer(gs)).toBe(true);
    expect(stempleKiVerkaufLeistung(gs)).toBe(gs);
  });

  it("Rueckweg wirkt ab dem naechsten Spieltag, Notbremse sofort", () => {
    const gs = stempleKiVerkaufLeistungNeuesSpiel(spielstand()) as unknown as { seasonState: Record<string, unknown> };
    process.env.OLY_KI_VERKAUF_LEISTUNG = "alt";
    const danach = stempleKiVerkaufLeistung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiVerkaufLeistungAktivFuer(danach, "md-1")).toBe(true);
    expect(kiVerkaufLeistungAktivFuer(danach, "md-2")).toBe(false);
    process.env.OLY_KI_VERKAUF_LEISTUNG = "alt-sofort";
    expect(kiVerkaufLeistungAktivFuer(danach, "md-1")).toBe(false);
  });
});
