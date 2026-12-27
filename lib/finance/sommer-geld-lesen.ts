/**
 * SOMMER_GELD, Lese-Seite (ohne Abhängigkeit auf die Budget-Rechnung, die sie aufruft). Doku `docs/regeln/sommer-geld.md`.
 *
 * Der Topf gilt von der Saisonabrechnung bis zum Start der neuen Saison: er trägt die Kennung der alten Saison, mit der neuen
 * Saison verfällt er von selbst und der Vorstand rechnet wieder wie immer.
 */
import type { GameState, SommerGeldTopf } from "@/lib/data/olyDataTypes";
import { sommerGeldAktivFuer } from "@/lib/resolve/sommer-geld";

export type { SommerGeldTopf };

export function sommerGeldTopfVon(gameState: GameState, teamId: string): SommerGeldTopf | null {
  const topf = gameState.seasonState?.sommerGeldToepfe?.[teamId];
  if (!topf || topf.seasonId !== gameState.season.id || !sommerGeldAktivFuer(gameState)) return null;
  return topf;
}
