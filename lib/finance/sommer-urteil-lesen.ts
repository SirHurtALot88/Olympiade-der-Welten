/**
 * SOMMER_GELD, Teil 2 (Chris 27.12., `docs/regeln/sommer-geld.md`): was vom Urteil des Vorstands gerade wirkt. Ohne Importe aus der
 * Budgetrechnung, damit `vorstand-budgetfreigabe.ts` es lesen kann.
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { GameState, SommerUrteil } from "@/lib/data/olyDataTypes";
import { sommerGeldAktivFuer } from "@/lib/resolve/sommer-geld";

export function sommerUrteilVon(gameState: GameState, teamId: string): SommerUrteil | null {
  const urteil = gameState.seasonState.sommerUrteile?.[teamId];
  return urteil && urteil.seasonId === gameState.season.id && sommerGeldAktivFuer(gameState) ? urteil : null;
}

/** Sein Urteil gilt bis zum Winter: die ersten zehn Spieltage der Saison und die Preseason davor. */
export function vorDemWinter(gameState: GameState): boolean {
  const nr = spieltagNummer(gameState.matchdayState?.matchdayId) ?? 1;
  return nr <= 10;
}

export function sommerUrteilWirkung(gameState: GameState, teamId: string): SommerUrteil | null {
  const urteil = sommerUrteilVon(gameState, teamId);
  return urteil && vorDemWinter(gameState) ? urteil : null;
}
