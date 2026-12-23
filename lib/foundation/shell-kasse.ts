/**
 * Kasse in der Shell-Kopfzeile (29.11., Nebel-Leck): zeigt IMMER die Kasse des Teams, das der angemeldete Manager steuert
 * (wie „Mein Team“ der Team-Seite), nie die des gerade betrachteten fremden Teams. Fremde Kassen gibt es nur als Spanne
 * (`kasseSpanne`, `lib/foundation/team-seiten-ansichten.ts`). Ohne eigenes Team (Zuschauer) steht keine Kasse.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { canOwnerManageTeam, getTeamControlSettings } from "@/lib/foundation/team-control-settings";

/** Das Team, dessen Kasse die Kopfzeile zeigt: das gewaehlte, wenn der Betrachter es steuert, sonst sein erstes eigenes. */
export function eigenesKopfzeilenTeamId(
  gameState: GameState,
  selectedTeamId: string | null | undefined,
  activeOwnerId: string | null | undefined,
): string | null {
  const darf = (teamId: string) => canOwnerManageTeam(getTeamControlSettings(gameState, teamId), activeOwnerId ?? undefined);
  if (selectedTeamId && darf(selectedTeamId)) return selectedTeamId;
  return gameState.teams.find((t) => darf(t.teamId))?.teamId ?? null;
}

/** Kasse fuer die Kopfzeile: nur vom eigenen Team. `ausStandRow` ist der Wert der Saisonzeile des gewaehlten Teams (Ersatz). */
export function kopfzeilenKasse(input: {
  gameState: GameState;
  selectedTeamId: string | null | undefined;
  activeOwnerId: string | null | undefined;
  ausStandRow?: number | null;
}): number | null {
  const eigen = eigenesKopfzeilenTeamId(input.gameState, input.selectedTeamId, input.activeOwnerId);
  if (!eigen) return null;
  // Zuerst der geladene Spielstand, die Saisonzeile nur als Ersatz: sie kommt aus einem eigenen Feed und kann nachhinken
  // (oder gerade die Vorsaison zeigen) — dann stand oben die alte Kasse (Rundgang 4, N1).
  const kasse = input.gameState.teams.find((t) => t.teamId === eigen)?.cash;
  if (typeof kasse === "number") return kasse;
  return eigen === input.selectedTeamId ? input.ausStandRow ?? null : null;
}
