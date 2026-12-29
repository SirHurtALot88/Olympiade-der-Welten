import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { buildPlayerPotentialDisplaySnapshot } from "@/lib/foundation/player-potential-display-service";
import { baueStaerkePotenzial, staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { gesamtwertAufNeueSkala } from "@/lib/resolve/attribut-skala";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";

/**
 * Das wahre Potenzial auf der Stärke-Skala, aus dem die GEZEIGTE Potenzial-Spanne entsteht. EINE Anzeige für Profil, Markt und
 * Scouting, sonst zeigen die Seiten für denselben Spieler verschiedene Spannen. Seit 29.12. dieselbe Zahl wie in
 * `potenzial-anzeige.ts` (echte Luft über der Stärke). Nur Anzeige: wer damit rechnet, nimmt `scoutPotenzialRechenwert`.
 */
export function scoutPotenzialWert(gameState: GameState, player: Player): number | null {
  return potenzialAnzeigeFuer(gameState, player.id)?.potenzial ?? null;
}

/**
 * Der Wert, mit dem die Scout-Profile rechnen (Treffer der Aufträge, Draft-Ziele der KI). Er kommt wie bisher aus den Obergrenzen
 * der Attribute: die Umstellung der Anzeige darf nicht ändern, wen Scouts und KI auswählen.
 */
export function scoutPotenzialRechenwert(gameState: GameState, player: Player): number | null {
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
