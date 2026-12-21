/**
 * Hakenstelle im Spieltagsabschluss (`matchday-progress-service`): bucht faellige Klauseln, solange die Notbremse `OLY_VERHANDLUNG_KLAUSELN=alt-sofort` nicht gezogen ist.
 * Bestehende Vertraege werden auch beim Rueckweg `alt` weiter gebucht (der Stempel schaltet nur neue Klauseln ab).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheKlauseln } from "@/lib/finance/klauseln-buchung";
import { verhandlungKlauselnNotbremse } from "@/lib/resolve/verhandlung-klauseln";

export function bucheKlauselnImAbschluss(gameState: GameState, matchdayId: string): GameState {
  if (!(gameState.seasonState.klauselVertraege?.length)) return gameState;
  if (verhandlungKlauselnNotbremse()) return gameState;
  return bucheKlauseln(gameState, matchdayId);
}
