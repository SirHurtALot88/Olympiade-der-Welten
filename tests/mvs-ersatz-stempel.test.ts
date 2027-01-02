import { afterEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { mvsErsatzFuer, stempleMvsErsatz, stempleMvsErsatzNeuesSpiel } from "@/lib/resolve/mvs-ersatz";
import { stempleMvsSkala } from "@/lib/resolve/mvs-skala";
import { ruhmRangwert, saisonMedaillenPunkte } from "@/lib/foundation/medaillen-punkte-saison";

const stand = () =>
  ({
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
    scenarioMeta: { gameMode: "battle" },
  }) as unknown as GameState;

afterEach(() => {
  delete process.env.OLY_MVS_ERSATZ;
});

describe("Regel mvsErsatz", () => {
  it("gilt nur für neue Spiele", () => {
    expect(mvsErsatzFuer(stand())).toBe("alt");
    expect(mvsErsatzFuer(stempleMvsErsatz(stand()))).toBe("alt");
    expect(mvsErsatzFuer(stempleMvsSkala(stand()))).toBe("alt");
    expect(mvsErsatzFuer(stempleMvsErsatzNeuesSpiel(stand()))).toBe("neu");
    expect(mvsErsatzFuer(stempleMvsSkala(stempleMvsErsatzNeuesSpiel(stand())))).toBe("neu");
  });

  it("Rückweg OLY_MVS_ERSATZ=alt", () => {
    process.env.OLY_MVS_ERSATZ = "alt";
    expect(mvsErsatzFuer(stempleMvsErsatzNeuesSpiel(stand()))).toBe("alt");
  });

  it("zählt Medaillenpunkte der laufenden Saison, PP entscheiden bei Gleichstand", () => {
    const s = stand();
    s.seasonState.matchdayResults = [{ id: "r1", seasonId: "season-1" }, { id: "r0", seasonId: "season-0" }] as never;
    s.seasonState.playerDisciplinePerformances = [
      { playerId: "a", matchdayResultId: "r1", rankInDiscipline: 1 },
      { playerId: "a", matchdayResultId: "r0", rankInDiscipline: 1 },
      { playerId: "b", matchdayResultId: "r1", rankInDiscipline: 40 },
    ] as never;
    const punkte = saisonMedaillenPunkte(s);
    expect(punkte.get("a")).toBe(5);
    expect(punkte.get("b")).toBe(0.1);
    expect(ruhmRangwert(5, 1)).toBeGreaterThan(ruhmRangwert(0.1, 99));
    expect(ruhmRangwert(5, 2)).toBeGreaterThan(ruhmRangwert(5, 1));
  });
});
