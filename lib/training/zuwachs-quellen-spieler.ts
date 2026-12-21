/**
 * ZUWACHS NACH QUELLE FÜR EINEN SPIELER (Chris, 21.12.): Prognose bis Saisonende mit dem Ziel, das die Buchung nimmt (gesetztes Ziel oder KI-Vorschlag),
 * zerlegt nach Einsätzen, Training, Einrichtung usw. Dieselbe Rechnung wie die Trainingsseite (`prognostiziereSaisonEntwicklung`), nur ohne Kaderliste.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { baueTrainingsZielKontext, bestimmeAusfallSpielerFuerSpieltag, bestimmeTrainingsZiel } from "@/lib/training/spieltag-training";
import type { ZuwachsQuellen } from "@/lib/training/zuwachs-quellen";

export function zuwachsQuellenFuerSpieler(gameState: GameState, playerId: string): ZuwachsQuellen | null {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return null;
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const ausfall = matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set<string>();
  const kontext = baueTrainingsZielKontext(gameState, matchdayId, ausfall);
  const bestimmt = bestimmeTrainingsZiel(kontext, player);
  if (!bestimmt) return null;
  const modus = player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";
  return prognostiziereSaisonEntwicklung({ gameState, player, ziel: bestimmt.ziel, quelle: bestimmt.quelle, modus })?.quellen ?? null;
}
