/**
 * UNVERKAEUFLICH (Chris 22.12.: „Nula gilt für P-S als unverkäuflich“; Regel `docs/regeln/wirtschaftssystem-welt.md`): die EINE Prüfstelle „ist dieser Spieler zu haben?“.
 * Vorerst nur Nula bei Project Suicide. Wer einen Verkaufs-, Angebots- oder Gebotsweg baut, fragt hier, statt selbst auf eine Kennung zu prüfen.
 * Kein Stempel: die Maskottchen-Regel (`ensureNulaOnProjectSuicide`) holt Nula ohnehin bei jedem Laden zurück, ein Verkauf hatte also nie Bestand.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { NULA_PLAYER_ID, NULA_TEAM_ID } from "@/lib/foundation/ensure-nula-on-project-suicide";

/** Grund-Code, den Kauf-, Verkaufs- und Angebotswege melden. */
export const UNVERKAEUFLICH_GRUND = "unverkaeuflich";

/** Der Satz, den die Oberfläche dazu zeigt. */
export const UNVERKAEUFLICH_TEXT = "Unverkäuflich: Project Suicide gibt Nula nie her, egal wie hoch das Gebot ist.";

export function istUnverkaeuflich(gameState: Pick<GameState, "rosters">, playerId: string | null | undefined): boolean {
  if (playerId !== NULA_PLAYER_ID) return false;
  return gameState.rosters.some((eintrag) => eintrag.playerId === NULA_PLAYER_ID && eintrag.teamId === NULA_TEAM_ID);
}
