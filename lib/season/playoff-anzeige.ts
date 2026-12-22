/**
 * Was der Saisonstand zum Playoff der GEZEIGTEN Saison anzeigt: gilt die Playoff-Regel, und gibt es schon Duelle?
 * Eine archivierte Saison liest ihren Schnappschuss, die laufende den Stempel und das festgeschriebene Ergebnis.
 */
import type { GameState, LeagueMovementPlayoffRecord, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";
import { leseSaisonHistorie } from "@/lib/persistence/foundation-season-history-projection";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { playoffErgebnisFuer } from "@/lib/season/auf-abstieg";

/** Gilt in der laufenden Saison dieses Spielstands das Playoff? Fuer Anzeigen, die keine Wertungsmodule lesen. */
export function mitPlayoffRegel(gameState: GameState): boolean {
  return aufstiegPlayoffFuer(gameState) === "neu";
}

export function saisonstandPlayoff(
  gameState: GameState,
  seasonId: string,
  archiviert: boolean,
): {
  aufstiegPlayoff: boolean;
  playoffDuelle: LeagueMovementPlayoffRecord[] | null;
  /** Die Duelle der laufenden Saison mit ihren Arena-Spielen (`null` vor dem letzten Spieltag und im Archiv). */
  playoffSerie: PlayoffArenaDuell[] | null;
  playoffDisziplinNamen: Record<string, string>;
} {
  const playoffDisziplinNamen = Object.fromEntries((gameState.disciplines ?? []).map((d) => [d.id, d.name]));
  if (archiviert) {
    const duelle = leseSaisonHistorie(gameState).find((e) => e.seasonId === seasonId)?.playoff ?? playoffErgebnisFuer(gameState, seasonId);
    return { aufstiegPlayoff: duelle != null, playoffDuelle: duelle, playoffSerie: null, playoffDisziplinNamen };
  }
  const serie = gameState.seasonState.playoffSerie;
  return {
    aufstiegPlayoff: aufstiegPlayoffFuer(gameState) === "neu",
    playoffDuelle: playoffErgebnisFuer(gameState, gameState.season.id),
    playoffSerie: serie?.seasonId === gameState.season.id ? serie.duelle : null,
    playoffDisziplinNamen,
  };
}
