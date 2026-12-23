/** Kurzer Schluessel fuer den Vertrag eines Spielers: aendert er sich (Kauf, Verkauf, Verlaengerung), sind offene Profile veraltet. */
import type { GameState } from "@/lib/data/olyDataTypes";

export function vertragsStandVon(gameState: Pick<GameState, "rosters">, playerId: string): string {
  const eintrag = gameState.rosters.find((r) => r.playerId === playerId);
  return eintrag ? `${eintrag.teamId}|${eintrag.salary}|${eintrag.contractLength}` : "frei";
}
