import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSaveContentSignature } from "@/lib/persistence/save-content-signature";

export function buildGameStateContentSignature(gameState: GameState): string {
  const seasonState = gameState.seasonState;
  return buildSaveContentSignature({
    seasonId: gameState.season.id,
    matchdayId: gameState.matchdayState.matchdayId,
    saveVersion: gameState.saveVersion ?? 0,
    lineupDraftCount: seasonState.lineupDrafts?.length ?? 0,
    transferHistoryCount: gameState.transferHistory?.length ?? 0,
    matchdayResults: seasonState.matchdayResults ?? [],
    standingsApplyLogs: seasonState.standingsApplyLogs ?? [],
    seasonSnapshots: seasonState.seasonSnapshots ?? [],
    disciplineResults: seasonState.disciplineResults ?? [],
  });
}

/**
 * Kennung für Listen, die der SERVER rechnet (31.12.): ohne das Saisonarchiv. Der Browser lädt es erst beim ersten Öffnen von
 * Saisonstand, Finanzen usw. nach; der Server hat es immer. Stand es in der Kennung, holte die Seite direkt danach alle Listen ein
 * zweites Mal und bekam dieselben Daten. Neue Archiv-Saisons entstehen nur mit neuer Saison und `saveVersion`, beide stehen drin.
 */
export function buildServerListenKennung(gameState: GameState): string {
  return buildGameStateContentSignature({ ...gameState, seasonState: { ...gameState.seasonState, seasonSnapshots: [] } });
}
