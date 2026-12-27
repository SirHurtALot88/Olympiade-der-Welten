/**
 * W4 (27.12.): Die Vorstandsprognose rechnet am Saisonende auf demselben Stand wie die Abrechnung (nach Sponsor, Apron,
 * Kredit), vorher auf dem heutigen Stand. Die Buchungsschritte sind hier ersetzt: geprüft wird, dass und in welcher Reihenfolge
 * die Kasse fortgeschrieben wird.
 */
import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";

const mitKasse = (gameState: GameState, delta: number) => ({
  ...gameState,
  teams: gameState.teams.map((team) => ({ ...team, cash: team.cash + delta })),
});

vi.mock("@/lib/sponsor/sponsor-settlement-service", () => ({
  applySponsorSettlement: ({ gameState }: { gameState: GameState }) => ({ applied: true, gameState: mitKasse(gameState, 5) }),
}));
vi.mock("@/lib/season/apron-settlement-service", () => ({
  applyApronSettlement: ({ gameState }: { gameState: GameState }) => ({ applied: true, gameState: mitKasse(gameState, -30) }),
}));
vi.mock("@/lib/finance/loan-service", () => ({
  applyLoanSettlement: (gameState: GameState) => ({ applied: true, gameState: mitKasse(gameState, -2) }),
}));
vi.mock("@/lib/season/form-card-penalty-service", () => ({
  applyFormCardPenaltyWithRerank: (gameState: GameState) => ({ gameState, warnings: [], applied: false }),
}));
vi.mock("@/lib/facilities/gebaeude-saisonbetraege", () => ({
  buildRows: () => [{ income: 4, upkeep: 1, status: "paid" }],
  resolveFacilityIncomeFaktor: () => 1,
}));
vi.mock("@/lib/facilities/facility-effects", () => ({ getTeamFacilityState: () => ({ facilities: {} }) }));
vi.mock("@/lib/arena/arena-gebaeude", () => ({ ohneAltesArenaGebaeude: (_: unknown, f: unknown) => f }));
vi.mock("@/lib/economy/team-beliebtheit", () => ({ computeTeamBeliebtheitFromGameState: () => ({ value: 1 }) }));
vi.mock("@/lib/board/team-season-objectives-service", () => ({
  // Ziel: Kasse nicht im Minus.
  buildTeamSeasonObjectiveSettlement: (gameState: GameState) => ({
    byTeamId: Object.fromEntries(gameState.teams.map((team) => [team.teamId, { cashDelta: team.cash >= 0 ? 3 : -1 }])),
  }),
}));

const { gameStateAmSaisonende } = await import("@/lib/board/saisonende-prognose-stand");
const { getObjectiveCashByTeam } = await import("@/lib/board/objective-settlement-cash-source");

function stand(gewertet: string[], extra: Partial<GameState> = {}): GameState {
  return {
    season: { id: "season-2", matchdayIds: ["md-1", "md-2"] },
    teams: [{ teamId: "T-C", cash: 20 }],
    seasonState: {
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-2", matchdayId, status: "preview_applied" })),
    },
    ...extra,
  } as unknown as GameState;
}

describe("Vorstandsprognose wie die Abrechnung", () => {
  it("vor dem letzten Spieltag bleibt es der heutige Stand", () => {
    const vorher = stand(["md-1"]);
    expect(gameStateAmSaisonende(vorher)).toBe(vorher);
    expect(getObjectiveCashByTeam(vorher).byTeamId.get("T-C")).toBe(3);
  });

  it("nach dem letzten Spieltag zählt die Kasse nach Sponsor, Apron, Gebäuden und Kreditrate", () => {
    const ende = stand(["md-1", "md-2"]);
    expect(gameStateAmSaisonende(ende).teams[0]!.cash).toBe(20 + 5 - 30 + 3 - 2);
    expect(getObjectiveCashByTeam(ende).byTeamId.get("T-C")).toBe(-1);
  });

  it("im Browser gilt für das eigene Team die Zahl vom Server", () => {
    const browser = stand(["md-1", "md-2"], { nebelKasse: { seasonId: "season-2", teamIds: [], raenge: { "T-C": { gehaltsquote: 1, cashPuffer: 1, kasse: 1, zielCashPrognose: -4 } } } });
    expect(getObjectiveCashByTeam(browser).byTeamId.get("T-C")).toBe(-4);
  });
});
