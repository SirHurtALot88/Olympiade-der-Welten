/**
 * KADERRÄNGE, WENN ER GEHT — aus dem Spielstand (29.11., Verhandlungsfenster Verlängerung und Verkaufsfenster).
 *
 * Dieselbe Rechnung wie der Transfermarkt-Reiter „Verkauf“ (`wirkungOhneSpieler` über `baueLigaStaerken`): Stärke je Disziplin = Ø der
 * besten sechs Eignungswerte (die Anzeige setzt `mitVerletzten`, die KI-Wege lassen Verletzte weg), Rang gegen die eigene Liga (ohne Liga-Zuordnung gegen alle Teams). Der Spieler
 * gehört dem eigenen Team, seine Werte sind voll bekannt — kein Scouting-Nebel betroffen. Nur lesen, kein Schreiben.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { baueLigaStaerken, wirkungOhneSpieler, type RangWirkung, type StaerkeSpieler } from "@/lib/market/transfermarkt-kaderstaerke";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";

export function kaderraengeWennErGeht(
  gameState: GameState,
  teamId: string,
  playerId: string,
  /** true: der Spieler selbst zählt auch dann mit, wenn er gerade verletzt ist (Verkaufs-Einschätzung: „was ist er dem Team wert?“). Standard aus. */
  optionen: { eigeneVerletzungIgnorieren?: boolean; mitVerletzten?: boolean } = {},
): RangWirkung[] {
  if (!teamId || !playerId) return [];
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const spieler: StaerkeSpieler[] = gameState.rosters.map((r) => ({
    playerId: r.playerId,
    teamId: r.teamId,
    ratings: spielerNachId.get(r.playerId)?.disciplineRatings ?? null,
  }));
  const liga = getLeagueOf(gameState, teamId);
  const teamIds = new Set(liga ? getLeagueTeamIds(gameState, liga) : gameState.teams.map((t) => t.teamId));
  teamIds.add(teamId);
  const verletzt = new Set(
    (gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId),
  );
  if (optionen.eigeneVerletzungIgnorieren) verletzt.delete(playerId);
  // Anzeige (02.01.): dieselbe Rechnung wie die Team-Seite, Verletzte zählen mit. Die KI-Wege bleiben beim alten Standard.
  if (optionen.mitVerletzten) verletzt.clear();
  const disziplinIds = [...DISZIPLINEN_GEORDNET] as string[];
  const staerken = baueLigaStaerken({ spieler, teamIds: [...teamIds], disziplinIds, ausgeschlossen: verletzt });
  return disziplinIds.map((disziplinId) => wirkungOhneSpieler({ spieler, staerken, teamId, disziplinId, playerId, ausgeschlossen: verletzt }));
}
