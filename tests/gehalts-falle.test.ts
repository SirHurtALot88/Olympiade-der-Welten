import { afterEach, describe, expect, it } from "vitest";

import { gehaltZuTeuer, istKlamm, ueblichesGehaltJeMarktwert } from "@/lib/ai/gehalts-falle";
import { facilityLevelDefinitionFuer, GELD_EINSTIEG_BAU } from "@/lib/facilities/facility-effects";

const stand = (gehalt: number) => {
  const players = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, marketValue: 10, displayMarketValue: 10 }));
  return {
    scenarioMeta: {},
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    players,
    rosters: players.map((p, i) => ({ id: `r${i}`, teamId: "T", playerId: p.id, salary: i === 0 ? gehalt : 2 })),
    teams: [{ teamId: "T", humanControlled: false }],
    teamIdentities: [],
  } as never;
};

describe("gehalts-falle", () => {
  afterEach(() => delete process.env.OLY_GEHALTSFALLE);

  it("misst am Median je Marktwert", () => {
    expect(ueblichesGehaltJeMarktwert(stand(2))).toBeCloseTo(0.2);
    expect(gehaltZuTeuer(stand(2), "T", 2.6, 10)).toBe(false);
    expect(gehaltZuTeuer(stand(2), "T", 4, 10)).toBe(true);
    // Kleiner Mehrbetrag bei kleinem Gehalt: kein Eingreifen.
    expect(gehaltZuTeuer(stand(2), "T", 0.7, 1)).toBe(false);
  });

  it("ist mit dem Rueckweg nie klamm", () => {
    process.env.OLY_GEHALTSFALLE = "alt";
    expect(istKlamm(stand(500), "T")).toBe(false);
  });

  it("macht nur Stufe 1 der Geldgebaeude guenstig und unterhaltsfrei", () => {
    const werte = { gebaeudeWerte: { akademieNachAlter: false, leidenPlaetze: false, einstiegGuenstig: true } };
    for (const id of ["fan_shop", "marketing_center"] as const) {
      expect(facilityLevelDefinitionFuer(werte, id, 1)).toMatchObject({ upgradeCost: GELD_EINSTIEG_BAU, seasonUpkeep: 0 });
      expect(facilityLevelDefinitionFuer(werte, id, 2)!.seasonUpkeep).toBeGreaterThan(0);
    }
    expect(facilityLevelDefinitionFuer(werte, "analytics_room", 1)!.seasonUpkeep).toBeGreaterThan(0);
  });
});
