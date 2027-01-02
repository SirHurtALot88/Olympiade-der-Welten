import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { klubPaketAktivFuer, stempleKlubPaket, stempleKlubPaketNeuesSpiel } from "@/lib/resolve/klub-paket";

const ENV = ["OLY_KLUB_PAKET", "NEXT_PUBLIC_OLY_KLUB_PAKET"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("klubPaket: nur neue Spiele, mit Rückweg", () => {
  beforeEach(() => ENV.forEach((n) => {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }));
  afterEach(() => ENV.forEach((n) => {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }));

  it("neues Spiel bekommt die Regel", () => {
    expect(klubPaketAktivFuer(stempleKlubPaketNeuesSpiel(spielstand()))).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch nach Laden", () => {
    expect(klubPaketAktivFuer(spielstand(["md-1"]))).toBe(false);
    expect(klubPaketAktivFuer(stempleKlubPaket(spielstand(["md-1"])))).toBe(false);
  });

  it("Notbremse schaltet sofort zurück", () => {
    const gs = stempleKlubPaketNeuesSpiel(spielstand());
    process.env.OLY_KLUB_PAKET = "alt-sofort";
    expect(klubPaketAktivFuer(gs)).toBe(false);
  });
});
