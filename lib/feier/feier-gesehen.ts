/**
 * SAISONENDE-FEIER: GESEHEN JE MANAGER (Chris, 29.11.: die Feier oeffnet sich einmal von selbst, ueberspringbar).
 *
 * Der Zustand haengt am Besitzer (`ownerId`), nicht am Spielstand (Mehrspieler): sieht Franky die Feier, oeffnet sie sich fuer Chris
 * trotzdem noch einmal von selbst. Gespeichert werden die Saison-Kennungen in `seasonState.feierGesehen[ownerId]`; geschrieben wird nur
 * ueber `POST /api/season/feier-gesehen` hinter `authorizeServerRoomWrite`. Muster: `lib/foundation/inbox-gelesen.ts`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap, getTeamOwner } from "@/lib/foundation/team-control-settings";

/** Mehr Saisons merken wir uns nicht: aeltere Feiern liegen laengst im Album. */
export const FEIER_GESEHEN_MAX = 60;

/**
 * Der Besitzer, unter dem das Team gefuehrt wird (derselbe Weg wie beim Postfach), aber NUR fuer menschliche Teams: ein KI-Team hat keine Feier
 * zu sehen, fuer es wird nie eine Marke geschrieben (`null`).
 */
export function feierBesitzerFuerTeam(gameState: GameState, teamId: string | null | undefined): string | null {
  if (!teamId) return null;
  const settings = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  if (!settings || settings.controlMode !== "manual") return null;
  return getTeamOwner(settings) ?? null;
}

export function feierGesehenFuer(gameState: GameState, ownerId: string | null | undefined): Set<string> {
  if (!ownerId) return new Set();
  return new Set(gameState.seasonState.feierGesehen?.[ownerId] ?? []);
}

export function hatFeierGesehen(gameState: GameState, ownerId: string | null | undefined, seasonId: string): boolean {
  return feierGesehenFuer(gameState, ownerId).has(seasonId);
}

/** Merkt die Feier einer Saison fuer einen Besitzer. Zweimal merken ist einmal merken (idempotent); sonst derselbe Spielstand zurueck. */
export function setzeFeierGesehen(gameState: GameState, ownerId: string, seasonId: string): GameState {
  const aktuell = gameState.seasonState.feierGesehen?.[ownerId] ?? [];
  if (aktuell.includes(seasonId)) return gameState;
  const liste = [...aktuell, seasonId].slice(-FEIER_GESEHEN_MAX);
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      feierGesehen: { ...(gameState.seasonState.feierGesehen ?? {}), [ownerId]: liste },
    },
  };
}
