import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verkaufsdruckSchwelleFuer, verkaufsdruckZielFuer, VERKAUFSDRUCK_BEZUG_GEHALT } from "@/lib/ai/verkaufsdruck-schwelle";
import { stempleLohnKlassenNeuesSpiel } from "@/lib/resolve/lohn-klassen";

const ENV = ["OLY_LOHN_KLASSEN", "NEXT_PUBLIC_OLY_LOHN_KLASSEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(neu: boolean) {
  const teams = ["A", "B", "C", "D"].map((teamId) => ({ teamId }));
  const rosters = [
    { teamId: "A", playerId: "a1", salary: 60 },
    { teamId: "A", playerId: "a2", salary: 60 },
    { teamId: "B", playerId: "b1", salary: 100 },
    { teamId: "C", playerId: "c1", salary: 40 },
    { teamId: "D", playerId: "d1", negotiatedAnnualSalary: 20, salary: 99 },
  ];
  const gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["m1", "m2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [], leagueByTeamId: { A: "liga1", B: "liga1", C: "liga2", D: "liga2" } },
    teams,
    rosters,
    players: [],
  } as never;
  return neu ? stempleLohnKlassenNeuesSpiel(gs) : gs;
}

describe("lohnklassen: Verkaufsdruck-Schwelle bindet an die Liga", () => {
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

  it("ohne Stempel (laufender Spielstand): fest 12 und 10, fuer jedes Team", () => {
    const gs = spielstand(false);
    for (const id of ["A", "B", "C", "D"]) {
      expect(verkaufsdruckSchwelleFuer(gs, id)).toBe(12);
      expect(verkaufsdruckZielFuer(gs, id)).toBe(10);
    }
  });

  it("mit Stempel: 12 mal mittlere Gehaltssumme der eigenen Liga durch 86; Liga 2 wird nicht doppelt so streng", () => {
    const gs = spielstand(true);
    // Liga 1: (120 + 100) / 2 = 110, Liga 2: (40 + 20) / 2 = 30
    expect(verkaufsdruckSchwelleFuer(gs, "A")).toBeCloseTo((12 * 110) / VERKAUFSDRUCK_BEZUG_GEHALT, 9);
    expect(verkaufsdruckSchwelleFuer(gs, "B")).toBeCloseTo((12 * 110) / VERKAUFSDRUCK_BEZUG_GEHALT, 9);
    expect(verkaufsdruckSchwelleFuer(gs, "C")).toBeCloseTo((12 * 30) / VERKAUFSDRUCK_BEZUG_GEHALT, 9);
    expect(verkaufsdruckZielFuer(gs, "C")).toBeCloseTo((10 * 30) / VERKAUFSDRUCK_BEZUG_GEHALT, 9);
    // Verhaeltnis Schwelle zu Gehaltssumme ist in beiden Ligen gleich
    expect(verkaufsdruckSchwelleFuer(gs, "A") / 110).toBeCloseTo(verkaufsdruckSchwelleFuer(gs, "C") / 30, 9);
  });

  it("Notbremse alt-sofort: wieder fest 12", () => {
    const gs = spielstand(true);
    process.env.OLY_LOHN_KLASSEN = "alt-sofort";
    expect(verkaufsdruckSchwelleFuer(gs, "A")).toBe(12);
  });

  it("unbekannte Liga: fest 12", () => {
    const gs = spielstand(true) as never as { seasonState: { leagueByTeamId?: unknown } };
    gs.seasonState.leagueByTeamId = undefined;
    expect(verkaufsdruckSchwelleFuer(gs as never, "A")).toBe(12);
  });
});
