import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { ueberschussPreisFaktor, verstaerkungsEifer } from "@/lib/market/ueberschuss-kauf";

function stand(kasse: number, format: "alt" | "neu" = "neu", liga = "liga1"): GameState {
  const rosters = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, teamId: "A", playerId: `p${i}`, salary: 5 }));
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-3", matchdayIds: ["season-3-matchday-1"] },
    seasonState: { seasonId: "season-3", leagueByTeamId: { A: liga }, kiUeberschussKauf: { seasonId: "season-3", wechsel: [{ ab: null, format }] } },
    teams: [{ teamId: "A", cash: kasse }],
    rosters,
    players: rosters.map((r, i) => ({ id: r.playerId, marketValue: 30 - i })),
  } as unknown as GameState;
}

describe("Ueberschuss-Kauf", () => {
  it("ohne Ueberschuss oder ohne Regel bleibt der Grundfaktor", () => {
    expect(ueberschussPreisFaktor(stand(50), "A", 40, 1.5)).toBe(1.5);
    expect(ueberschussPreisFaktor(stand(500, "alt"), "A", 40, 1.5)).toBe(1.5);
  });

  it("waechst stufenlos mit dem Ueberschuss und bleibt unter 2", () => {
    const werte = [60, 100, 200, 1000, 100000].map((k) => ueberschussPreisFaktor(stand(k), "A", 40, 1.3));
    for (let i = 1; i < werte.length; i += 1) expect(werte[i]).toBeGreaterThan(werte[i - 1]!);
    expect(werte[0]).toBeGreaterThan(1.3);
    expect(werte.at(-1)).toBeLessThan(2);
  });

  it("die 2. Liga ist vorsichtiger", () => {
    expect(ueberschussPreisFaktor(stand(200, "neu", "liga2"), "A", 40, 1.3)).toBeLessThan(ueberschussPreisFaktor(stand(200), "A", 40, 1.3));
  });
});
