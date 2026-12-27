/**
 * „SOLL PAUSIEREN“ (27.12.): der Mensch hat den Vorschlag der Assistentin angenommen. Je Team und Spieltag, verfällt mit ihm.
 * „Lücken füllen“, „Beste Aufstellung“ und die Automatik lassen den Spieler aus, solange ein anderer den Platz füllen kann;
 * von Hand aufstellen geht immer und löscht die Marke. Klein und ohne schwere Abhängigkeiten: Aufstellungs-KI und Browser lesen es.
 */
import type { GameState, PausenMarke } from "@/lib/data/olyDataTypes";

export function pausenMarkenFuer(gameState: GameState, teamId: string, matchdayId: string | null | undefined): PausenMarke[] {
  return (gameState.seasonState.pausenMarken ?? []).filter(
    (m) => m.teamId === teamId && m.seasonId === gameState.season.id && m.matchdayId === matchdayId,
  );
}

export function sollPausieren(gameState: GameState, teamId: string, playerId: string, matchdayId: string | null | undefined): boolean {
  return pausenMarkenFuer(gameState, teamId, matchdayId).some((m) => m.playerId === playerId);
}

function mitMarken(gameState: GameState, marken: PausenMarke[]): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, pausenMarken: marken } };
}

/** Marke setzen; Marken früherer Saisons fallen dabei weg. */
export function setzePausenMarke(gameState: GameState, marke: Omit<PausenMarke, "seasonId">): GameState {
  const andere = (gameState.seasonState.pausenMarken ?? []).filter(
    (m) => m.seasonId === gameState.season.id && !(m.teamId === marke.teamId && m.matchdayId === marke.matchdayId && m.playerId === marke.playerId),
  );
  return mitMarken(gameState, [...andere, { ...marke, seasonId: gameState.season.id }]);
}

/** Der Mensch hat diese Spieler selbst aufgestellt: ihre Marken dieses Spieltags sind erledigt. */
export function loeschePausenMarken(gameState: GameState, teamId: string, matchdayId: string, playerIds: Iterable<string>): GameState {
  const weg = new Set(playerIds);
  const alle = gameState.seasonState.pausenMarken ?? [];
  const bleiben = alle.filter((m) => !(m.teamId === teamId && m.matchdayId === matchdayId && weg.has(m.playerId)));
  return bleiben.length === alle.length ? gameState : mitMarken(gameState, bleiben);
}
