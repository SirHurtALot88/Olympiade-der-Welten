import type { GameState, Player, PlayerDemandRecord, TeamCaptainRecord } from "@/lib/data/olyDataTypes";
import { buildTeamPlayerDemandMap } from "@/lib/morale/player-demands-service";
import { baueKapitaensDatensatz } from "@/lib/morale/kapitaens-binde";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import type { PlayerTrainingMode as TrainingMode } from "@/lib/training/training-plan-types";

function stableDemandFulfillmentHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shouldAiAttemptDemandFulfillment(gameState: GameState, demand: PlayerDemandRecord, probabilityPct = 38) {
  const key = [gameState.season.id, demand.teamId, demand.demandId, "ai-demand-fulfill"].join(":");
  return stableDemandFulfillmentHash(key) % 100 < probabilityPct;
}

function buildCaptainRecordForPlayer(gameState: GameState, teamId: string, player: Player): TeamCaptainRecord {
  // Eine Rechenstelle fuer den Datensatz (07.12., lib/morale/kapitaens-binde.ts); vorher stand die Fuehrungsformel hier als Kopie.
  return baueKapitaensDatensatz(gameState, teamId, player, "ai_demand_fulfillment_captain");
}

function setPlayerTrainingMode(gameState: GameState, playerId: string, mode: TrainingMode): GameState {
  return {
    ...gameState,
    players: gameState.players.map((player) => (player.id === playerId ? { ...player, trainingMode: mode } : player)),
  };
}

function assignTeamCaptain(gameState: GameState, teamId: string, captain: TeamCaptainRecord): GameState {
  const existing = (gameState.teamCaptains ?? []).filter(
    (entry) => !(entry.seasonId === gameState.season.id && entry.teamId === teamId),
  );
  return {
    ...gameState,
    teamCaptains: [...existing, captain],
  };
}

export type AiPlayerDemandFulfillmentResult = {
  gameState: GameState;
  fulfilledDemandIds: string[];
  reasons: string[];
};

export function applyAiTeamPlayerDemandFulfillment(input: {
  gameState: GameState;
  teamId: string;
  probabilityPct?: number;
}): AiPlayerDemandFulfillmentResult {
  const controlMode = input.gameState.seasonState.teamControlSettings?.[input.teamId]?.controlMode ?? "ai";
  if (controlMode === "manual") {
    return { gameState: input.gameState, fulfilledDemandIds: [], reasons: [] };
  }

  const playersById = new Map(input.gameState.players.map((player) => [player.id, player] as const));
  const demandMap = buildTeamPlayerDemandMap(input.gameState, input.teamId);
  let nextGameState = input.gameState;
  const fulfilledDemandIds: string[] = [];
  const reasons: string[] = [];

  for (const [playerId, demands] of demandMap.entries()) {
    const player = playersById.get(playerId);
    if (!player) continue;

    for (const demand of demands) {
      if (demand.status === "fulfilled" || demand.status === "failed") continue;
      if (!shouldAiAttemptDemandFulfillment(nextGameState, demand, input.probabilityPct)) continue;

      if (demand.type === "training_mode" && typeof demand.targetValue === "string") {
        const preferredMode = demand.targetValue as TrainingMode;
        if ((player.trainingMode ?? "mittel") !== preferredMode) {
          nextGameState = setPlayerTrainingMode(nextGameState, playerId, preferredMode);
          fulfilledDemandIds.push(demand.demandId);
          reasons.push(`${player.name}: Trainingsmodus → ${preferredMode}`);
        }
        continue;
      }

      // KAPITAENS-PROFIL (07.12.): mit Regel "profil" waehlt die KI Kapitaen und Vize nur ueber `kapitaensVorschlag` (dieselbe Funktion wie der
      // Vorschlag fuer Menschen), nicht ueber Forderungen. Die Forderung zaehlt dann als erfuellt, wenn der Spieler die Binde ohnehin bekommt.
      if (demand.type === "captaincy" && !kapitaensProfilAktiv(nextGameState)) {
        const currentCaptain = (nextGameState.teamCaptains ?? []).find(
          (entry) => entry.seasonId === nextGameState.season.id && entry.teamId === input.teamId,
        );
        if (currentCaptain?.playerId !== playerId) {
          nextGameState = assignTeamCaptain(nextGameState, input.teamId, buildCaptainRecordForPlayer(nextGameState, input.teamId, player));
          fulfilledDemandIds.push(demand.demandId);
          reasons.push(`${player.name}: Captain-Rolle übernommen`);
        }
      }
    }
  }

  return { gameState: nextGameState, fulfilledDemandIds, reasons };
}

export function applyAiLeaguePlayerDemandFulfillment(gameState: GameState, probabilityPct = 38): GameState {
  let next = gameState;
  for (const team of gameState.teams) {
    const result = applyAiTeamPlayerDemandFulfillment({ gameState: next, teamId: team.teamId, probabilityPct });
    next = result.gameState;
  }
  return next;
}
