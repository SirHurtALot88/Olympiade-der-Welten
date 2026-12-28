/**
 * Was der Vermittler von diesem Verkauf behält (8 %, Stempel `verkaufsWege`). EINE Frage für Kasse danach, „Zugesagt“ und die Prognose.
 * Ohne Vermittler oder ohne Regel 0. Rein, auch im Browser.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";

export function vermittlerGebuehrVon(gameState: GameState, verkauf: { betrag: number; vermittler?: boolean | null; verkaufsweg?: { art: string } | null }): number {
  if (!verkauf.vermittler && verkauf.verkaufsweg?.art !== "vermittler") return 0;
  return verkaufsWegeAktivFuer(gameState) ? vermittlerGebuehrAuf(verkauf.betrag) : 0;
}
