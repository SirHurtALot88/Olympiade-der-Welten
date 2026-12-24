/**
 * Wann steht im Spielerprofil der Reiter „Bericht“? Nur bei fremden Spielern in Spielen mit Stempel `scoutKraft`: für eigene Spieler gibt es
 * keinen Scout-Bericht, und ohne Scout-Kraft keine Scout-Note. Reine Anzeige, im Browser nutzbar.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";

export function scoutBerichtReiterFuer(gameState: GameState | null | undefined, teamId: string | null | undefined, playerId: string | null | undefined): boolean {
  if (!gameState || !teamId || !playerId || !scoutKraftAktivFuer(gameState)) return false;
  return !(gameState.rosters ?? []).some((r) => r.teamId === teamId && r.playerId === playerId);
}
