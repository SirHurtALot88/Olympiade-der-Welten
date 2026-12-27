/**
 * Ligaränge, die der Browser nicht selbst rechnen kann: Er bekommt fremde Kassen nur als Stufe (lib/finance/nebel-kasse-filter.ts).
 * Der Server rechnet sie auf dem exakten Stand, mit denselben Funktionen wie die Buchung, und gibt nur die Ränge der verwalteten
 * Teams mit. Rang 1 ist immer der beste.
 */
import { getObjectiveCashByTeam } from "@/lib/board/objective-settlement-cash-source";
import { alleSpieltageGewertet } from "@/lib/board/saisonende-prognose-stand";
import { exakteKassenZielRaenge } from "@/lib/board/team-season-objectives-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

export function exakteLigaRaenge(gameState: GameState, teamIds: string[]): NonNullable<NonNullable<GameState["nebelKasse"]>["raenge"]> {
  if (teamIds.length === 0) return {};
  // Nur Anzeige, aber auf dem Ausliefer-Weg des Spielstands: Ein Fehler hier darf nie das Laden verhindern. Ohne Ränge rechnet
  // der Browser selbst (ungenauer) weiter.
  let ziele: ReturnType<typeof exakteKassenZielRaenge>;
  try {
    ziele = exakteKassenZielRaenge(gameState, teamIds);
  } catch (error) {
    console.warn("[exakte-raenge] Ligaränge nicht berechenbar", error instanceof Error ? error.message : error);
    return {};
  }
  // Nur nach dem letzten Spieltag: dann rechnet der Server die Vorstandsprognose wie die Abrechnung (sonst reicht der Rang oben).
  const zielCash = alleSpieltageGewertet(gameState) ? getObjectiveCashByTeam(gameState, teamIds).byTeamId : new Map<string, number>();
  const split = isLeagueSplitActive(gameState);
  return Object.fromEntries(
    teamIds.flatMap((teamId) => {
      const team = gameState.teams.find((t) => t.teamId === teamId);
      if (!team) return [];
      const tier = split ? getLeagueOf(gameState, teamId) : null;
      const liga = gameState.teams.filter((t) => !tier || getLeagueOf(gameState, t.teamId) === tier);
      const kasse = 1 + liga.filter((t) => (t.cash ?? 0) > (team.cash ?? 0)).length;
      return [[teamId, { ...ziele[teamId]!, kasse, ...(zielCash.has(teamId) ? { zielCashPrognose: zielCash.get(teamId)! } : {}) }] as const];
    }),
  );
}
