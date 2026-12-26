/**
 * DIE DREI TÖPFE FÜR EINEN SPIELER (26.12., Chris: „was ist schon gebucht und was ist der Forecast“): dieselbe Rechnung wie die
 * Kaderliste der Trainingsseite (`training-modern-modell.ts`), damit Profil und Trainingsseite dieselben Zahlen zeigen. Reine Anzeige.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { baueTrainingsZielKontext, bestimmeAusfallSpielerFuerSpieltag, bestimmeTrainingsZiel } from "@/lib/training/spieltag-training";
import { baueZuwachsToepfe, type ZuwachsToepfe } from "@/lib/training/zuwachs-toepfe";

export function zuwachsToepfeFuerSpieler(gameState: GameState, playerId: string): ZuwachsToepfe | null {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return null;
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const ausfall = matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set<string>();
  const bestimmt = bestimmeTrainingsZiel(baueTrainingsZielKontext(gameState, matchdayId, ausfall), player);
  if (!bestimmt) return null;
  const modus = player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";
  const saison = prognostiziereSaisonEntwicklung({ gameState, player, ziel: bestimmt.ziel, quelle: bestimmt.quelle, modus });
  if (!saison) return null;
  return baueZuwachsToepfe(gameState, player, { training: saison.training, grund: saison.grund, leistung: saison.leistung, abbau: saison.abbau });
}
