import { describe, expect, it } from "vitest";

import { assessPlayerBoardTrust } from "@/lib/ai/player-board-trust-service";

describe("player board trust service", () => {
  it("penalizes expensive starters when actual ranks trail expected ranks", () => {
    const result = assessPlayerBoardTrust({
      boardConfidence: 5.5,
      appearances: 8,
      averageContribution: 24,
      averageFinalScore: 41,
      expectedPerformanceValue: 78,
      contractLength: 1,
      salary: 18,
      marketValue: 88,
      purchasePrice: 90,
      currentValue: 62,
      ovrRank: 11,
      actualPpsRank: 35,
      actualMvsRank: 38,
      expectedAxisRank: 11,
      actualAxisPpsRank: 31,
      weakTeamFit: false,
    });

    expect(result.trustScore).toBeLessThan(30);
    expect(result.reasons).toContain("actual_rank_below_expected_rank");
    expect(result.reasons).toContain("expensive_player_underperformed");
    expect(result.reasons).toContain("market_value_loss_after_purchase");
    expect(result.renewalPolicy).not.toBe("normal");
  });

  it("keeps more patience for cheap depth players with acceptable rank gaps", () => {
    const result = assessPlayerBoardTrust({
      boardConfidence: 5.5,
      appearances: 5,
      averageContribution: 42,
      averageFinalScore: 52,
      expectedPerformanceValue: 58,
      contractLength: 2,
      salary: 3,
      marketValue: 15,
      purchasePrice: 14,
      currentValue: 16,
      ovrRank: 40,
      actualPpsRank: 48,
      actualMvsRank: 44,
      weakTeamFit: false,
    });

    expect(result.trustScore).toBeGreaterThanOrEqual(52);
    expect(result.reasons).toContain("cheap_player_value_patience");
    expect(result.renewalPolicy).toBe("normal");
  });

  it("rewards players who outperform expected rank", () => {
    const result = assessPlayerBoardTrust({
      boardConfidence: 5,
      appearances: 7,
      averageContribution: 70,
      averageFinalScore: 76,
      expectedPerformanceValue: 64,
      contractLength: 2,
      salary: 7,
      marketValue: 35,
      purchasePrice: 34,
      currentValue: 45,
      ovrRank: 28,
      actualPpsRank: 10,
      actualMvsRank: 12,
      expectedAxisRank: 24,
      actualAxisPpsRank: 8,
      weakTeamFit: false,
    });

    expect(result.trustScore).toBeGreaterThan(55);
    expect(result.reasons).toContain("outperformed_expected_rank");
  });

  it("does not block renewal for productive league elite players", () => {
    const result = assessPlayerBoardTrust({
      boardConfidence: 1,
      appearances: 10,
      averageContribution: 3.1,
      averageFinalScore: 70.4,
      expectedPerformanceValue: 100,
      contractLength: 2,
      salary: 14.15,
      marketValue: 66.06,
      purchasePrice: 60,
      currentValue: 66.06,
      ovrRank: 1,
      actualPpsRank: 1,
      actualMvsRank: 1,
      expectedAxisRank: 1,
      actualAxisPpsRank: 2,
      rankPoolSize: 280,
      weakTeamFit: false,
    });

    expect(result.renewalPolicy).not.toBe("do_not_renew");
    expect(result.renewalPolicy).toBe("salary_cap");
    expect(result.reasons).not.toContain("performance_below_board_expectation");
    expect(result.reasons).toContain("elite_player_retention_floor");
  });

  it.each([
    [3, 20, "critical"],
    [6, 60, "neutral"],
    [9, 90, "happy"],
  ])("reads team confidence %s on the 1 to 10 scale", (boardConfidence, trustScore, mood) => {
    const result = assessPlayerBoardTrust({
      boardConfidence,
      appearances: 0,
      averageContribution: null,
      averageFinalScore: null,
      expectedPerformanceValue: 60,
      contractLength: 2,
      weakTeamFit: false,
    });

    expect(result.trustScore).toBe(trustScore);
    expect(result.mood).toBe(mood);
  });
});
