import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";

/**
 * Das wahre Potenzial auf der Stärke-Skala, aus dem die Potenzial-Spanne entsteht. EINE Rechnung für Profil, Markt und
 * Scouting, sonst zeigen die Seiten für denselben Spieler verschiedene Spannen (das gespeicherte Potenzial steht auf der
 * alten Skala). Seit 29.12. ist es dieselbe Zahl wie in `potenzial-anzeige.ts` (echte Luft über der Stärke).
 */
export function scoutPotenzialWert(gameState: GameState, player: Player): number | null {
  return potenzialAnzeigeFuer(gameState, player.id)?.potenzial ?? null;
}
