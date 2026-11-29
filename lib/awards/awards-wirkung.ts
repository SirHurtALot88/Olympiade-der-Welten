/**
 * AWARDS-WIRKUNG (29.11., Konzept 11.4): Moral und Werbewert eines Spielers aus der Award-Vergabe. Eigene kleine Datei ohne Marketing-
 * Import, damit Moral-Dienst und Marketing sie lesen koennen, ohne einen Kreis mit `awards-vergabe.ts` zu bilden.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { awardsWirkungAktiv, gueltigerAwardsStempel } from "@/lib/awards/awards-regel";
import type { AwardsWirkung } from "@/lib/awards/awards-typen";

function wirkungFuer(gameState: GameState, playerId: string): AwardsWirkung | null {
  if (!awardsWirkungAktiv(gameState)) return null;
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  const v = gameState.seasonState?.awardsVergabe;
  if (v && v.seasonId === seasonId && v.wirkung[playerId]) return v.wirkung[playerId]!;
  return gueltigerAwardsStempel(gameState)?.wirkungVorsaison?.[playerId] ?? null;
}

/** Moral-Zuschlag eines Spielers durch Awards (0 bis +12): Vergabe der laufenden Saison oder die der Vorsaison aus dem Stempel. */
export function awardsMoralZuschlag(gameState: GameState, playerId: string): { punkte: number; text: string } | null {
  const w = wirkungFuer(gameState, playerId);
  return w && w.moral > 0 ? { punkte: w.moral, text: w.text } : null;
}

/** Werbewert (0 bis 15): fliesst als `schub` in die Reichweite des Marketings (hoechstens 20). */
export function awardsWerbewertFuer(gameState: GameState, playerId: string): number {
  return wirkungFuer(gameState, playerId)?.werbewert ?? 0;
}
