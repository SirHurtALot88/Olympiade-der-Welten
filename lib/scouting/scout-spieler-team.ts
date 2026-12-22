/**
 * Team, in dem ein Spieler jetzt spielt (Chris, 21.12.: im Scouting steht überall dabei, bei welchem Team er ist). Blatt-Modul, nur Anzeige.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

/** Name des Teams, in dessen Kader der Spieler steht, sonst `null` (frei, ohne Team). */
export function teamNameDesSpielers(gameState: Pick<GameState, "rosters" | "teams">, playerId: string): string | null {
  const eintrag = (gameState.rosters ?? []).find((r) => r.playerId === playerId);
  if (!eintrag) return null;
  return gameState.teams.find((t) => t.teamId === eintrag.teamId)?.name ?? "Anderer Klub";
}
