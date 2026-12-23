/**
 * Zeigt die Karriereseite die Geschichte eines Spielers? Nur in seiner ersten Saison (22.12., `docs/design/karriereseite-22-12.md`).
 * Der Reiter Charakter zeigt sie seit 23.12. immer (Lore, `lib/lore/spieler-lore.ts`).
 */
import { lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

export function istErsteSaison(gameState: GameState, playerId: string): boolean {
  const fruehere = lebenslaufFuerSpieler(gameState, playerId)?.fruehere ?? [];
  const fruehesEnde = fruehere.reduce((max, f) => Math.max(max, f.saison), 0);
  return (parseSeasonNumber(gameState.season.id) || 1) <= fruehesEnde + 1;
}
