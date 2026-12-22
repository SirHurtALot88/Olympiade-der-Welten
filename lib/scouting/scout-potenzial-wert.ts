import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { buildPlayerPotentialDisplaySnapshot } from "@/lib/foundation/player-potential-display-service";
import { baueStaerkePotenzial, staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { gesamtwertAufNeueSkala } from "@/lib/resolve/attribut-skala";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";

/**
 * Das wahre Potenzial auf der Stärke-Skala, aus dem die Potenzial-Spanne entsteht. EINE Rechnung für Profil, Markt und
 * Scouting, sonst zeigen die Seiten für denselben Spieler verschiedene Spannen (das gespeicherte Potenzial steht auf der
 * alten Skala).
 */
export function scoutPotenzialWert(gameState: GameState, player: Player): number | null {
  const roh = resolvePlayerPotentialScoreFromGameState({ gameState, playerId: player.id });
  if (roh == null) return null;
  const decken = buildPlayerPotentialDisplaySnapshot({ gameState, player, saveId: gameState.season.id })?.attributeCeilingPreview ?? [];
  const wert = gesamtwertAufNeueSkala(gameState, roh);
  return baueStaerkePotenzial(
    player.attributeSheetStats ?? {},
    decken.map((zeile) => ({ ...zeile, ceilingRevealed: true })),
    staerkeSkalaFuer(gameState),
    { von: wert, bis: wert },
  ).potenzial;
}
