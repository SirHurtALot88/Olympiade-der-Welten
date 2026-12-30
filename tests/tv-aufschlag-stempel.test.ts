import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TV_AUFSCHLAG, stempleTvAufschlag, stempleTvAufschlagNeuesSpiel, tvAufschlagAktivFuer, tvAufschlagSchalter } from "@/lib/resolve/tv-aufschlag";

const ENV = ["OLY_TV_AUFSCHLAG", "NEXT_PUBLIC_OLY_TV_AUFSCHLAG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never;
}

describe("tv-aufschlag: Stempel und Rueckweg", () => {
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

  it("nur neue Spiele: Laden macht einen laufenden Spielstand nie neu", () => {
    expect(tvAufschlagAktivFuer(stempleTvAufschlag(spielstand()))).toBe(false);
  });

  it("neues Spiel traegt den Aufschlag, der Rueckweg schaltet ihn ab", () => {
    const neu = stempleTvAufschlag(stempleTvAufschlagNeuesSpiel(spielstand()));
    expect(tvAufschlagAktivFuer(neu)).toBe(true);
    process.env.OLY_TV_AUFSCHLAG = "alt-sofort";
    expect(tvAufschlagSchalter()).toBe("alt");
    expect(tvAufschlagAktivFuer(neu)).toBe(false);
  });

  it("Liga 1 zu Liga 2 je Klub bleibt 1,75", () => {
    expect(TV_AUFSCHLAG.jeKlub[1] / TV_AUFSCHLAG.jeKlub[2]).toBeCloseTo(1.75, 2);
  });
});
