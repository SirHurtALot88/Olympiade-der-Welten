/**
 * VERTRAGS-MITTE, der Merker „der Klub verlaengert nicht“ (`seasonState.vertragsMitteAbgabe`, Doku `docs/regeln/vertrags-mitte.md`).
 * Kleines Modul ohne Markt-Importe, damit die Transferliste ihn lesen kann.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

export type AbgabeMerker = NonNullable<GameState["seasonState"]["vertragsMitteAbgabe"]>["liste"][number];

export function abgabeMerker(gameState: GameState): AbgabeMerker[] {
  const stand = gameState.seasonState.vertragsMitteAbgabe;
  return stand && stand.seasonId === gameState.season.id ? stand.liste : [];
}

/** Setzt oder erneuert den Merker eines Spielers. */
export function mitAbgabeMerker(gameState: GameState, merker: AbgabeMerker): GameState {
  const liste = [...abgabeMerker(gameState).filter((e) => e.teamId !== merker.teamId || e.playerId !== merker.playerId), merker];
  return { ...gameState, seasonState: { ...gameState.seasonState, vertragsMitteAbgabe: { seasonId: gameState.season.id, liste } } };
}

export function ohneAbgabeMerker(gameState: GameState, teamId: string, playerId: string): GameState {
  const bisher = abgabeMerker(gameState);
  const liste = bisher.filter((e) => e.teamId !== teamId || e.playerId !== playerId);
  if (liste.length === bisher.length) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vertragsMitteAbgabe: { seasonId: gameState.season.id, liste } } };
}
