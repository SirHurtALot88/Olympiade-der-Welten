/**
 * DER PLAYOFF-SPIELTAG WIRD GEBUCHT (22.12.): er zählt wie ein Extra-Spieltag. Ist eine Runde gespielt, werden Belastung und
 * Verletzungen der beiden Teams gebucht (dieselbe Funktion wie an jedem Spieltag, also derselbe Wurf wie in der Arena) und das
 * Heimteam bekommt die Zuschauereinnahmen. Kein zusätzliches Gehalt, keine Tabellenpunkte. Rein.
 */
import { rechnePlayoffHeimspiel } from "@/lib/arena/arena-stand";
import type { GameState, PlayoffArenaDuell } from "@/lib/data/olyDataTypes";
import { applyFatigueAndInjuryAfterMatchday } from "@/lib/fatigue/fatigue-injury-service";
import { playoffSicht } from "@/lib/season/playoff-spielstand";

const runde1 = (wert: number) => Math.round(wert * 10) / 10;

/** Belastung und Verletzungen der beiden Duell-Teams; alle anderen Teams bleiben unberührt. */
function buchePlayoffBelastung(gameState: GameState, saveId: string, teamIds: ReadonlySet<string>, matchdayId: string): GameState {
  const sicht = playoffSicht(gameState, matchdayId);
  const nurDuell = { ...sicht, rosters: sicht.rosters.filter((r) => teamIds.has(r.teamId)) };
  const gebucht = applyFatigueAndInjuryAfterMatchday({
    gameState: nurDuell,
    saveId,
    seasonId: gameState.season.id,
    matchdayId,
    matchdayResultId: matchdayId,
    timestamp: new Date().toISOString(),
  }).gameState;
  const spieler = new Set(nurDuell.rosters.map((r) => r.playerId));
  const neu = new Map(gebucht.players.filter((p) => spieler.has(p.id)).map((p) => [p.id, p] as const));
  return {
    ...gameState,
    players: gameState.players.map((p) => neu.get(p.id) ?? p),
    seasonState: {
      ...gameState.seasonState,
      playerAvailabilityState: [
        ...(gameState.seasonState.playerAvailabilityState ?? []).filter((e) => !teamIds.has(e.teamId)),
        ...(gebucht.seasonState.playerAvailabilityState ?? []).filter((e) => teamIds.has(e.teamId)),
      ],
      injuryEvents: gebucht.seasonState.injuryEvents,
      disciplineHighlights: gebucht.seasonState.disciplineHighlights,
    },
  };
}

/** Zuschauereinnahmen des Heimteams: auf die letzte Spieltagszeile der Saison, damit Kasse, GuV und Kontoauszug sie führen. */
function buchePlayoffKasse(gameState: GameState, heimTeamId: string, gegnerId: string, matchdayId: string): GameState {
  const ledger = gameState.seasonState.spieltagFinanzen ?? [];
  const letzte = ledger
    .filter((z) => z.seasonId === gameState.season.id && z.teamId === heimTeamId)
    .sort((a, b) => b.matchdayIndex - a.matchdayIndex)[0];
  const stand = gameState.seasonState.arena?.[heimTeamId];
  // Ohne Finanzen je Spieltag gibt es keine Tageskasse; ein schon gebuchtes Heimspiel wird nicht zweimal gezahlt.
  if (!letzte || !stand || stand.heimspiele.some((h) => h.matchdayId === matchdayId)) return gameState;
  const heimspiel = rechnePlayoffHeimspiel(gameState, heimTeamId, gegnerId, matchdayId);
  if (!heimspiel) return gameState;
  const betrag = runde1(heimspiel.tickets);
  return {
    ...gameState,
    teams: gameState.teams.map((t) => (t.teamId === heimTeamId ? { ...t, cash: Math.round((t.cash + betrag) * 100) / 100 } : t)),
    seasonState: {
      ...gameState.seasonState,
      spieltagFinanzen: ledger.map((z) =>
        z === letzte
          ? { ...z, tickets: runde1((z.tickets ?? 0) + betrag), playoffTickets: runde1((z.playoffTickets ?? 0) + betrag), cashDelta: runde1(z.cashDelta + betrag) }
          : z,
      ),
      arena: { ...gameState.seasonState.arena, [heimTeamId]: { ...stand, heimspiele: [...stand.heimspiele, heimspiel] } },
    },
  };
}

export function buchePlayoffSpieltag(gameState: GameState, input: { saveId: string; duell: PlayoffArenaDuell; matchdayId: string }): GameState {
  const { duell, matchdayId, saveId } = input;
  const teamIds = new Set([duell.liga1TeamId, duell.liga2TeamId]);
  return buchePlayoffKasse(buchePlayoffBelastung(gameState, saveId, teamIds, matchdayId), duell.liga1TeamId, duell.liga2TeamId, matchdayId);
}
