/**
 * „HEUTE GEGEN UNS“ auf dem Teamprofil des Tagesgegners (27.12.). Keine eigene Rechnung: Ränge, erwartete Namen und Spannen
 * kommen aus `baueGegnerVorschau` (Startseite), gesehen mit dem Scouting des Betrachters. `null`, wenn das gezeigte Team heute
 * nicht der Gegner ist.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSpieltagsUebersicht } from "@/lib/foundation/season-matchday-fixtures-overview";
import { baueGegnerVorschau, type GegnerVorschau } from "@/lib/foundation/start-kalender/gegner-vorschau";
import { vierergruppenFuer } from "@/lib/foundation/startseite-modern";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { getOpponentOf } from "@/lib/season/season-fixture-schedule";

export type HeuteGegenUns = GegnerVorschau & { spieltag: number; heim: boolean };

/** Der nächste offene Spieltag, gezählt wie auf der Startseite; `null` nach dem Saisonende. */
function offenerSpieltag(gameState: GameState): { matchdayId: string; nummer: number } | null {
  const ids = gameState.season.matchdayIds;
  const gespielt = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied")
      .map((r) => r.matchdayId),
  ).size;
  if (isSeasonEndPhase(gameState.gamePhase) || gespielt >= ids.length) return null;
  return ids[gespielt] ? { matchdayId: ids[gespielt]!, nummer: gespielt + 1 } : null;
}

export function baueHeuteGegenUns(input: { gameState: GameState; meinTeamId: string; gegnerTeamId: string }): HeuteGegenUns | null {
  const { gameState, meinTeamId, gegnerTeamId } = input;
  const offen = offenerSpieltag(gameState);
  if (!offen || getOpponentOf(gameState, meinTeamId, offen.matchdayId) !== gegnerTeamId) return null;
  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  let gruppen: ReturnType<typeof vierergruppenFuer> = [];
  try {
    gruppen = vierergruppenFuer(buildSpieltagsUebersicht(gameState, offen.matchdayId), meinTeamId);
  } catch {
    // ohne Übersicht: jede Disziplin als Duell
  }
  const vorschau = baueGegnerVorschau({
    gameState,
    teamId: meinTeamId,
    matchdayId: offen.matchdayId,
    karten: gruppen.map((g) => ({
      disciplineId: g.disciplineId,
      art: "vierer" as const,
      gruppe: g.mitglieder.map((m) => ({ teamId: m.teamId, name: teamName(m.teamId), logoUrl: null, logoInitials: "", rang: null, staerke: 0, istEigen: m.teamId === meinTeamId })),
    })),
  });
  if (!vorschau) return null;
  const heim = (gameState.seasonState.schedule ?? []).some((f) => f.matchdayId === offen.matchdayId && f.homeTeamId === meinTeamId);
  return { ...vorschau, spieltag: offen.nummer, heim };
}
