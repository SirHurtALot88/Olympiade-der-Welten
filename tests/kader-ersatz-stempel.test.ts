import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaderErsatzAktivFuer, stempleKaderErsatz, stempleKaderErsatzNeuesSpiel } from "@/lib/resolve/kader-ersatz";

const ENV = ["OLY_KADER_ERSATZ", "NEXT_PUBLIC_OLY_KADER_ERSATZ"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("kader-ersatz: Stempel und Rueckweg", () => {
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

  it("neues Spiel: an ab Saisonbeginn", () => {
    expect(kaderErsatzAktivFuer(stempleKaderErsatzNeuesSpiel(spielstand()))).toBe(true);
  });

  it("laufendes Spiel ohne Marke bleibt alt", () => {
    expect(kaderErsatzAktivFuer(stempleKaderErsatz(spielstand(["md-1"])))).toBe(false);
    expect(kaderErsatzAktivFuer(spielstand())).toBe(false);
  });

  it("Rueckweg und Notbremse", () => {
    const gs = stempleKaderErsatzNeuesSpiel(spielstand());
    process.env.OLY_KADER_ERSATZ = "alt-sofort";
    expect(kaderErsatzAktivFuer(gs)).toBe(false);
  });
});
