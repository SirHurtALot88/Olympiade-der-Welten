/**
 * Wo steht die Geschichte eines Spielers (`flavorDe`)? In seiner ersten Saison auf der Karriereseite, danach im Reiter
 * Charakter (Entscheidung 22.12., `docs/design/karriereseite-22-12.md`). Beide Reiter fragen diese eine Regel.
 */
import { lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

export function istErsteSaison(gameState: GameState, playerId: string): boolean {
  const fruehere = lebenslaufFuerSpieler(gameState, playerId)?.fruehere ?? [];
  const fruehesEnde = fruehere.reduce((max, f) => Math.max(max, f.saison), 0);
  return (parseSeasonNumber(gameState.season.id) || 1) <= fruehesEnde + 1;
}
