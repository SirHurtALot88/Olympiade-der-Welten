import { potenzialAnzeigeFuer, type AnzeigeSpanne } from "@/lib/foundation/potenzial-anzeige";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";

/** Spalte in den Stufen-Grenzen des Bretts (wie `OVR_SPALTE`). */
export const POTENZIAL_SPALTE = "potenzial";

/**
 * Potenzial eines freien Spielers im Draft (Chris, 24.12.), dieselbe Zahl wie im Profil (Stärke-Skala). Unter den Scouting-Spannen
 * rechnet der Server die Spanne (der Browser kennt den wahren Wert nicht), ältere Stände rechnen die Scout-Spanne wie der
 * Transfermarkt um. Nie der wahre Wert.
 */
export function draftPotenzial(gameState: GameState, item: TransfermarktFreeAgentItem): AnzeigeSpanne | null {
  if (item.scoutSpannen) {
    const s = item.scoutSpannen.potenzial;
    return s ? { von: s.von, bis: s.bis, exakt: s.exakt } : null;
  }
  const r = item.potentialRange;
  return r ? (potenzialAnzeigeFuer(gameState, item.playerId)?.potenzialSpanne(r.min, r.max) ?? null) : null;
}

export const potenzialMitte = (p: AnzeigeSpanne | null | undefined): number | null => (p ? (p.von + p.bis) / 2 : null);
