/**
 * Wer fragt, darf beim Reiter „Awards“ Gehalt, Werbegeld, Stärke-Zuwachs und Marktwert dieses Spielers sehen?
 * Gleiche Regel wie das übrige Profil (`player-detail-drawer.ts`): die übliche Sichtbarkeit, und unter den Scouting-Spannen
 * (Stempel `scoutSpannen`, nur neue Spiele) ist jeder Spieler außerhalb des eigenen Teams verdeckt, auch wenn der
 * Entwickler-Schalter sonst alles zeigt. Awards und Ergebnisse selbst sind öffentlich und davon nicht betroffen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { resolvePlayerAttributeVisibility } from "@/lib/foundation/server-player-visibility";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";

export function awardsZahlenVerdeckt(input: { gameState: GameState; playerId: string; requestingTeamId: string | null }): boolean {
  const teamId = input.requestingTeamId?.trim() || null;
  if (teamId && scoutSpannenAktivFuer(input.gameState)) {
    const imEigenenKader = input.gameState.rosters.some((eintrag) => eintrag.playerId === input.playerId && eintrag.teamId === teamId);
    if (!imEigenenKader) return true;
  }
  return resolvePlayerAttributeVisibility(input) !== "exact";
}
