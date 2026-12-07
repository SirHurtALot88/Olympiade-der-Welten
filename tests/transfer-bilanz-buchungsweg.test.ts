/**
 * TRANSFER-BILANZ am echten Buchungsweg: `LegacyMatchdayResultApplyService` bucht den Halbzeit-Spieltag; die Bilanz steht danach genau einmal im
 * Spielstand, und ein erneutes Buchen desselben Spieltags (`forceReplace`) laesst die alte Bilanz stehen (gewollte Idempotenz).
 * Die Saison hat hier vier Spieltage, damit Spieltag 2 die Halbzeit ist (Halbzeit = Haelfte der Spieltage).
 */
import { describe, expect, it } from "vitest";

import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { applyAiLegacyLineupBatchLocally } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { loadLocalLegacyLineupContext } from "@/lib/lineups/legacy-lineup-local-service";
import { APPLY_CONFIRM_TOKEN, LegacyMatchdayResultApplyService } from "@/lib/resolve/legacy-matchday-result-apply-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

function createInMemoryPersistence(gameState: GameState): PersistenceService {
  let save: PersistedSaveGame = {
    saveId: "test-save",
    name: "Test Save",
    status: "active",
    createdAt: "2026-06-06T00:00:00.000Z",
    updatedAt: "2026-06-06T00:00:00.000Z",
    gameState: structuredClone(gameState),
  };

  return {
    bootstrapSingleplayerSave() {
      return { save: structuredClone(save), createdFromSeed: false };
    },
    getActiveSave() {
      return structuredClone(save);
    },
    getSaveById(saveId) {
      return save.saveId === saveId ? structuredClone(save) : null;
    },
    saveSingleplayerState(saveId, nextGameState) {
      if (save.saveId !== saveId) throw new Error(`Unknown save ${saveId}`);
      save = { ...save, updatedAt: "2026-06-06T00:00:01.000Z", gameState: structuredClone(nextGameState) };
      return save;
    },
    createSave() {
      throw new Error("Not implemented in test persistence.");
    },
    createFreshSeasonOneSave() {
      throw new Error("Not implemented in test persistence.");
    },
    cloneSave() {
      throw new Error("Not implemented in test persistence.");
    },
    activateSave(saveId) {
      return save.saveId === saveId ? structuredClone(save) : null;
    },
    listSaves() {
      return [
        {
          saveId: save.saveId,
          name: save.name,
          status: save.status,
          createdAt: save.createdAt,
          updatedAt: save.updatedAt,
        },
      ];
    },
  };
}

function topUpRostersForLineupMinimum(gameState: GameState, saveId = "test-save") {
  const persistence = createInMemoryPersistence(gameState);
  const contextResult = loadLocalLegacyLineupContext(
    {
      saveId,
      seasonId: gameState.season.id,
      matchdayId: gameState.matchdayState.matchdayId,
      teamId: gameState.teams[0]!.teamId,
    },
    persistence,
  );
  if (!contextResult.ok) throw new Error(contextResult.errors.join(" | "));

  const requiredUniquePlayers =
    (contextResult.context.matchdayContract?.discipline1?.requiredPlayers ?? 0) +
    (contextResult.context.matchdayContract?.discipline2?.requiredPlayers ?? 0);
  const usedPlayerIds = new Set(gameState.rosters.map((entry) => entry.playerId));
  const freePlayers = gameState.players.filter((player) => !usedPlayerIds.has(player.id));
  let poolIndex = 0;
  let rosterCounter = gameState.rosters.length;

  for (const team of gameState.teams) {
    const teamRoster = gameState.rosters.filter((entry) => entry.teamId === team.teamId);
    const shortfall = Math.max(0, requiredUniquePlayers - teamRoster.length);
    for (let index = 0; index < shortfall; index += 1) {
      const player = freePlayers[poolIndex];
      if (!player) throw new Error("Not enough free players to top up lineup test rosters.");
      poolIndex += 1;
      gameState.rosters.push({
        id: `test-auto-roster-${rosterCounter}`,
        teamId: team.teamId,
        playerId: player.id,
        contractLength: 3,
        salary: Math.round(player.salaryDemand),
        upkeep: Math.round(player.salaryDemand),
        purchasePrice: Math.round(player.marketValue),
        currentValue: Math.round(player.marketValue),
        joinedSeasonId: gameState.season.id,
      });
      rosterCounter += 1;
    }
  }
}

function makeAllAiGameState() {
  const gameState = createFreshSeasonOneGameState();
  topUpRostersForLineupMinimum(gameState);
  const existingSettings = gameState.seasonState.teamControlSettings ?? {};
  gameState.seasonState.teamControlSettings = Object.fromEntries(
    gameState.teams.map((team) => [
      team.teamId,
      {
        ...existingSettings[team.teamId],
        teamId: team.teamId,
        controlMode: "ai" as const,
        aiLineupPreviewEnabled: true,
        aiLineupApplyEnabled: true,
        aiLineupAutoApplyEnabled: false,
        aiTransferPreviewEnabled: false,
        aiTransferAutoApplyEnabled: false,
        aiSellPreviewEnabled: false,
        aiSellAutoApplyEnabled: false,
        notes: null,
        strategyLock: null,
      },
    ]),
  );
  return gameState;
}


describe("Transfer-Bilanz im Buchungsweg", () => {
  it("Spieltag zweimal gebucht ergibt genau eine Bilanz je Team", async () => {
    const gs = makeAllAiGameState();
    gs.season.matchdayIds = gs.season.matchdayIds.slice(0, 4);
    gs.matchdayState.matchdayId = gs.season.matchdayIds[1]!; // Halbzeit bei vier Spieltagen = Spieltag 2
    const scope = { saveId: "test-save", seasonId: gs.season.id, matchdayId: gs.matchdayState.matchdayId };
    const persistence = createInMemoryPersistence(gs);
    applyAiLegacyLineupBatchLocally({ ...scope, dryRun: false, includeWarningTeams: true, overwriteExisting: false }, persistence);
    const service = new LegacyMatchdayResultApplyService(undefined, undefined, persistence);
    const eingabe = { ...scope, source: "sqlite" as const, execute: true, dryRun: false, confirm: APPLY_CONFIRM_TOKEN };
    const erst = await service.applyLegacyMatchdayResult(eingabe);
    expect(erst.ok).toBe(true);
    const nachErst = persistence.getSaveById("test-save")!.gameState.seasonState.transferBilanzen ?? [];
    expect(nachErst).toHaveLength(gs.teams.length);
    expect(nachErst.every((b) => b.anlass === "halbzeit" && b.matchdayId === scope.matchdayId)).toBe(true);
    const zweit = await service.applyLegacyMatchdayResult({ ...eingabe, forceReplace: true });
    expect(zweit.ok).toBe(true);
    const nachZweit = persistence.getSaveById("test-save")!.gameState.seasonState.transferBilanzen ?? [];
    expect(nachZweit).toHaveLength(gs.teams.length);
    expect(nachZweit.map((b) => b.gebuchtAm)).toEqual(nachErst.map((b) => b.gebuchtAm));
  }, 300_000);
});
