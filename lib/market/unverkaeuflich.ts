/**
 * UNVERKAEUFLICH (Chris 22.12.: „Nula gilt für P-S als unverkäuflich“; Regel `docs/regeln/wirtschaftssystem-welt.md`): die EINE Prüfstelle „ist dieser Spieler zu haben?“.
 * Vorerst nur Nula bei Project Suicide. Wer einen Verkaufs-, Angebots- oder Gebotsweg baut, fragt hier, statt selbst auf eine Kennung zu prüfen.
 * Kein Stempel: die Maskottchen-Regel (`ensureNulaOnProjectSuicide`) holt Nula ohnehin bei jedem Laden zurück, ein Verkauf hatte also nie Bestand.
 */
import { istSportinvalide, ruhestaendlerIds, SPORTINVALIDE_TEXT } from "@/lib/alter/karriere-aus-lesen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { NULA_PLAYER_ID, NULA_TEAM_ID } from "@/lib/foundation/ensure-nula-on-project-suicide";

/** Grund-Code, den Kauf-, Verkaufs- und Angebotswege melden. */
export const UNVERKAEUFLICH_GRUND = "unverkaeuflich";

/** Der Satz, den die Oberfläche dazu zeigt. */
export const UNVERKAEUFLICH_TEXT = "Unverkäuflich: Project Suicide gibt Nula nie her, egal wie hoch das Gebot ist.";

export const RUHESTAND_TEXT = "Karriereende: Er ist nicht mehr zu verpflichten.";

/** Der Satz zum Grund dieses Spielers. */
export function unverkaeuflichText(gameState: Partial<Pick<GameState, "season" | "seasonState">>, playerId: string | null | undefined): string {
  if (istSportinvalide(gameState, playerId)) return SPORTINVALIDE_TEXT;
  return playerId && ruhestaendlerIds(gameState).has(playerId) ? RUHESTAND_TEXT : UNVERKAEUFLICH_TEXT;
}

export function istUnverkaeuflich(
  gameState: Pick<GameState, "rosters"> & Partial<Pick<GameState, "season" | "seasonState">>,
  playerId: string | null | undefined,
): boolean {
  // Wer die Karriere durch eine Verletzung beendet, geht am Saisonende: bis dahin kein Verkauf, Kauf oder Angebot.
  if (istSportinvalide(gameState, playerId)) return true;
  // Vollzogenes Karriereende bis zur Wiedergeburt: vereinslos, aber nicht mehr zu haben.
  if (playerId && ruhestaendlerIds(gameState).has(playerId)) return true;
  if (playerId !== NULA_PLAYER_ID) return false;
  return gameState.rosters.some((eintrag) => eintrag.playerId === NULA_PLAYER_ID && eintrag.teamId === NULA_TEAM_ID);
}
