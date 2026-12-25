import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * Test-Fixtures, die nur den Spieltags-Ablauf prüfen: die Saisonstart-Wahlen (Kapitän, Trainingshärte, Prämien; 25.12.) gelten als getroffen.
 * Eigene Tests dafür: `tests/saisonstart-wahlen.test.ts`.
 */
export function mitSaisonstartWahlen(gameState: GameState, teamId = "M-M"): GameState {
  const seasonId = gameState.season.id;
  const playerId = gameState.rosters.find((r) => r.teamId === teamId)?.playerId;
  return {
    ...gameState,
    teamCaptains: gameState.teamCaptains ?? (playerId ? [{ seasonId, teamId, playerId, playerName: playerId } as never] : undefined),
    seasonState: {
      ...gameState.seasonState,
      trainingIntensityConfirmations: { [teamId]: { teamId, seasonId, confirmedAt: "test", sourcePlanId: "test" } },
      vorstandPraemien: { [teamId]: { seasonId } as never },
    },
  };
}
