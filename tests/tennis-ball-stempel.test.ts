import { afterEach, describe, expect, it } from "vitest";
import { stempleTennisBallNeuesSpiel, tennisBallFuer, tennisBallUmschlag } from "@/lib/resolve/tennis-ball";

const ENV = ["OLY_TENNIS_BALL", "NEXT_PUBLIC_OLY_TENNIS_BALL"] as const;

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    rosters: [{ id: "r1" }],
    players: [],
  } as never;
}

// "Laufendes Spiel bleibt unveraendert" deckt tests/laufendes-spiel-unveraendert.test.ts ab.
describe("tennis-ball: Stempel, Rueckweg und Umschlag", () => {
  afterEach(() => {
    for (const n of ENV) delete process.env[n];
  });

  it("Umschlag nur fuer Tennis (und alle) im neuen Spiel", () => {
    const neu = stempleTennisBallNeuesSpiel(spielstand());
    expect(tennisBallUmschlag(neu, "tennis", "md-1")).toEqual({ tennisBall: "neu" });
    expect(tennisBallUmschlag(neu, "alle", "md-1")).toEqual({ tennisBall: "neu" });
    expect(tennisBallUmschlag(neu, "fechten", "md-1")).toEqual({});
    expect(tennisBallUmschlag(spielstand(), "tennis", "md-1")).toEqual({});
  });

  it("Schalter alt: ein neues Spiel bleibt beim festen Vergleich", () => {
    process.env.OLY_TENNIS_BALL = "alt";
    expect(tennisBallFuer(stempleTennisBallNeuesSpiel(spielstand()), "md-1")).toBe("alt");
  });
});
