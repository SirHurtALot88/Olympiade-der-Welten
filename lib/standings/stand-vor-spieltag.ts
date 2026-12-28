import type { GameState } from "@/lib/data/olyDataTypes";
import { buildStandingsMatchdayRankPair } from "@/lib/foundation/season-standings-matchday-rank-delta";

/**
 * NUR ANZEIGE: die Tabelle wie vor dem Spieltag, fuer jemanden, der noch zuschaut (Chris, 28.12.).
 * Flache Kopie, in der nur Punkte und Rang zurueckstehen; wird nie gespeichert oder gerechnet.
 */
export function standVorSpieltag(gameState: GameState, matchdayId: string): GameState {
  const standings = gameState.seasonState?.standings;
  if (!standings || !Object.values(standings).some((z) => z?.matchdayBaselineId === matchdayId)) return gameState;
  const paare = buildStandingsMatchdayRankPair(
    gameState.teams.map((t) => ({ teamId: t.teamId, teamName: t.name })),
    standings,
    gameState,
  );
  const vorher: typeof standings = {};
  for (const [teamId, z] of Object.entries(standings)) {
    vorher[teamId] =
      z?.matchdayBaselineId === matchdayId
        ? { ...z, points: z.matchdayBaselinePoints ?? z.points, rank: paare.get(teamId)?.previousRank ?? null }
        : z;
  }
  return { ...gameState, seasonState: { ...gameState.seasonState, standings: vorher } };
}
