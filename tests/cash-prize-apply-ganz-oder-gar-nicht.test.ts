/**
 * LANGLAUF, Saison 3: die Abrechnung brach nach Sponsor, Apron und acht Gebäude-Buchungen ab. Wegen des Sponsor-Logs galt die Saison
 * danach als bezahlt; Vorstandsprämien und die übrigen Gebäude wurden nie gebucht. Ein Abbruch darf deshalb nichts hinterlassen.
 */
import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { CASH_PRIZE_APPLY_CONFIRM_TOKEN, executeCashPrizeApply } from "@/lib/season/cash-prize-apply-service";

const { abbruch } = vi.hoisted(() => ({ abbruch: { an: true } }));

vi.mock("@/lib/season/prize-money-preview", () => ({
  buildPrizeMoneyPreview: vi.fn(async ({ saveId, seasonId }: { saveId: string; seasonId: string }) => ({
    items: [],
    blockedRules: [],
    globalWarnings: [],
    scope: { saveId, seasonId },
  })),
}));
vi.mock("@/lib/sponsor/sponsor-settlement-service", async (original) => ({
  ...(await original<typeof import("@/lib/sponsor/sponsor-settlement-service")>()),
  applySponsorSettlement: vi.fn(({ gameState }: { gameState: GameState }) => ({
    applied: true,
    gameState: { ...gameState, teams: gameState.teams.map((team, i) => (i === 0 ? { ...team, cash: 123.4 } : team)) },
  })),
}));
vi.mock("@/lib/season/season-end-tail-settlement", () => ({
  applySeasonEndTail: vi.fn(({ gameState }: { gameState: GameState }) => {
    if (abbruch.an) throw new Error("server_neustart");
    return { gameState, loanSettlementApplied: false, objectiveRewardsApplied: false, standingsGuvRefreshedTeams: [] };
  }),
}));

const persistence = createPersistenceService();
const { save } = persistence.bootstrapSingleplayerSave();
const aufDerPlatte = () => createSaveRepository().getSaveById(save.saveId)!.gameState;
const buche = () =>
  executeCashPrizeApply(
    { saveId: save.saveId, seasonId: save.gameState.season.id, phase: "season_end", confirm: CASH_PRIZE_APPLY_CONFIRM_TOKEN },
    persistence,
  );

describe("Saisonabrechnung ganz oder gar nicht", () => {
  it("hinterlaesst bei einem Abbruch nichts und bucht beim zweiten Versuch alles", async () => {
    const vorher = aufDerPlatte();
    await expect(buche()).rejects.toThrow("server_neustart");
    expect(aufDerPlatte().teams[0]!.cash).toBe(vorher.teams[0]!.cash);
    expect(aufDerPlatte().seasonState.cashPrizeApplyLogs ?? []).toHaveLength(0);

    abbruch.an = false;
    await buche();
    expect(aufDerPlatte().teams[0]!.cash).toBe(123.4);
    expect(aufDerPlatte().seasonState.cashPrizeApplyLogs ?? []).toHaveLength(1);
  });
});
