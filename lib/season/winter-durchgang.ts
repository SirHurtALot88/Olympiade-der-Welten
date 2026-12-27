/**
 * DER MERKER „DURCHGANG DER WINTERWOCHE STEHT AUS“ (27.12.). Rein. „Fertig“ schließt die Woche und speichert sie, erst danach
 * rechnet der Durchgang der Klubs (`winterpause-wirkung.ts`). Stirbt der Server dazwischen, sagt dieser Merker, was fehlt. Er wird
 * im selben Schreibvorgang gelöscht, der den Durchgang bucht: einmal nachgeholt, nie doppelt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { WinterWoche } from "@/lib/foundation/saison-woche/winterpause-brett";

export function merkeWinterDurchgang(gameState: GameState, woche: WinterWoche): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, winterDurchgangOffen: { seasonId: gameState.season.id, woche } } };
}

export function offenerWinterDurchgang(gameState: GameState): WinterWoche | null {
  const offen = gameState.seasonState.winterDurchgangOffen;
  return offen && offen.seasonId === gameState.season.id ? offen.woche : null;
}

export function erledigeWinterDurchgang(gameState: GameState): GameState {
  if (!gameState.seasonState.winterDurchgangOffen) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, winterDurchgangOffen: null } };
}
