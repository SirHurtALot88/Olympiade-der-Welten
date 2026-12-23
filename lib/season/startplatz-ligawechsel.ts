/**
 * STARTPLATZ NACH EINEM LIGAWECHSEL (Regel `startplatzLiga`, lib/resolve/startplatz-liga.ts).
 *
 * Auf- und Absteiger bekommen dieselben festen Plaetze wie beim Erwartungsrang (`aufAbsteigerPlaetzeFuerSaisonwechsel`, 28.11.): Aufsteiger hinten, Absteiger vorn,
 * jeweils in ihrer alten Reihenfolge. Die Gebliebenen fuellen die freien Plaetze ihrer Liga in ihrer alten Reihenfolge. Damit ist jeder Platz je Liga genau einmal vergeben.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { aufAbsteigerPlaetzeFuerSaisonwechsel } from "@/lib/resolve/wirtschafts-regeln";
import { findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

/**
 * Platz je Team in der Liga der NEUEN Saison; `gameState` ist die abgeschlossene Saison nach Auf-/Abstieg, `alteRaenge` ihre Endtabelle.
 * `null` ohne Liga-Split oder ohne Bewegungsprotokoll (dann bleibt der alte Rang).
 */
export function plaetzeNachLigawechsel(gameState: GameState, alteRaenge: ReadonlyArray<{ teamId: string; rank: number }>): Map<string, number> | null {
  if (!isLeagueSplitActive(gameState)) return null;
  const log = findLeagueMovementLog(gameState, gameState.season.id);
  if (!log) return null;
  const rang = new Map(alteRaenge.map((e) => [e.teamId, e.rank] as const));
  const groesse = new Map<string | null, number>();
  for (const { teamId } of alteRaenge) groesse.set(getLeagueOf(gameState, teamId), (groesse.get(getLeagueOf(gameState, teamId)) ?? 0) + 1);
  const plaetze = new Map(
    Object.entries(
      aufAbsteigerPlaetzeFuerSaisonwechsel(
        log.promotedTeamIds,
        log.relegatedTeamIds,
        (teamId) => groesse.get(getLeagueOf(gameState, teamId)) ?? 0,
        (teamId) => rang.get(teamId) ?? Number.POSITIVE_INFINITY,
      ),
    ),
  );
  const belegt = new Set([...plaetze].map(([teamId, platz]) => `${getLeagueOf(gameState, teamId)}|${platz}`));
  const naechster = new Map<string | null, number>();
  for (const { teamId } of [...alteRaenge].sort((a, b) => a.rank - b.rank)) {
    if (plaetze.has(teamId)) continue;
    const liga = getLeagueOf(gameState, teamId);
    let platz = naechster.get(liga) ?? 1;
    while (belegt.has(`${liga}|${platz}`)) platz += 1;
    plaetze.set(teamId, platz);
    naechster.set(liga, platz + 1);
  }
  return plaetze;
}
