import { describe, expect, it } from "vitest";
import { GELDPLAN, klubGeldplan } from "@/lib/finance/klub-geldplan";

function stand(cash: number, gehalt: number) {
  return {
    gamePhase: "season_active",
    season: { id: "season-2", matchdayIds: [] },
    matchdayState: null,
    teams: [{ teamId: "T", shortCode: "T", cash }],
    teamIdentities: [],
    players: [],
    rosters: Array.from({ length: 12 }, (_, i) => ({ teamId: "T", playerId: `p${i}`, salary: gehalt, contractLength: 2 })),
    seasonState: { seasonId: "season-2", standings: {}, loans: [] },
  } as never;
}

describe("klubGeldplan: Verteilung", () => {
  it("fuellt die Toepfe in fester Reihenfolge und gibt nie mehr aus, als da ist", () => {
    const plan = klubGeldplan(stand(100, 2), "T");
    expect(plan.toepfe.map((t) => t.id)).toEqual(["gehalt_raten", "kader", "apron", "ruecklage", "schulden", "verjuengen", "wunsch", "verleihen"]);
    const verteilt = plan.toepfe.filter((t) => t.id !== "verleihen").reduce((s, t) => s + t.betrag, 0);
    expect(verteilt + plan.verleihen).toBeLessThanOrEqual(plan.kasse + plan.einnahmen + 0.05);
    expect(plan.gehaltJahr).toBe(24);
    expect(plan.toepfe[3]!.betrag).toBeLessThanOrEqual(plan.einnahmenJahr * GELDPLAN.ruecklageAnteil * GELDPLAN.ruecklageUnsicher + 0.05);
  });

  it("ohne Geld fuer die Gehaelter: Fehlbetrag, kein Kaufgeld", () => {
    const plan = klubGeldplan(stand(0, 50), "T");
    expect(plan.fehlbetrag).toBeGreaterThan(0);
    expect(plan.kaufGeld).toBe(0);
  });
});
