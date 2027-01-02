import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { klubNutzenAktivFuer, stempleKlubNutzen, stempleKlubNutzenNeuesSpiel } from "@/lib/resolve/klub-nutzen";

const ENV = ["OLY_KLUB_NUTZEN", "NEXT_PUBLIC_OLY_KLUB_NUTZEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("klubNutzen: nur neue Spiele, mit Rückweg", () => {
  beforeEach(() => ENV.forEach((n) => {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }));
  afterEach(() => ENV.forEach((n) => {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }));

  it("neues Spiel bekommt die Regel", () => {
    expect(klubNutzenAktivFuer(stempleKlubNutzenNeuesSpiel(spielstand()))).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch nach Laden", () => {
    expect(klubNutzenAktivFuer(spielstand(["md-1"]))).toBe(false);
    expect(klubNutzenAktivFuer(stempleKlubNutzen(spielstand(["md-1"])))).toBe(false);
  });

  it("Notbremse schaltet sofort zurück", () => {
    const gs = stempleKlubNutzenNeuesSpiel(spielstand());
    process.env.OLY_KLUB_NUTZEN = "alt-sofort";
    expect(klubNutzenAktivFuer(gs)).toBe(false);
  });
});
