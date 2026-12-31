/**
 * ANTWORT AUF DEN KABINENBRIEF (B01): schreibt sie an den Fall im Buch, bucht die Strafe obendrauf in den Liga-Topf (wie die Klubstrafe
 * beim Karten-Gespraech) und den Wechselwunsch. Gerufen nur aus `bucheFolgen` (lib/ereignisse/anwenden.ts).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { EreignisFolge } from "@/lib/ereignisse/typen";
import { verteileTopf, mitKasse } from "@/lib/resolve/karten-strafe-buchung";
import { getLeagueOf } from "@/lib/season/league-split";

export function bucheBestechungsAntwort(gameState: GameState, teamId: string, f: Extract<EreignisFolge, { art: "bestechung" }>): GameState {
  const faelle = gameState.seasonState.bestechungsBuch?.faelle ?? [];
  const i = faelle.findIndex((x) => x.seasonId === f.seasonId && x.matchdayId === f.matchdayId && x.teamId === teamId);
  if (i < 0 || faelle[i]!.antwort) return gameState;
  let stand: GameState = {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      bestechungsBuch: { faelle: faelle.map((x, n) => (n === i ? { ...x, antwort: f.antwort, antwortAb: f.ab ?? 0, haltung: f.haltung } : x)) },
    },
  };
  if (f.strafeCent) {
    const liga = getLeagueOf(stand, teamId) ?? "liga";
    const kasse = new Map<string, number>();
    const dazu = (id: string, c: number) => kasse.set(id, (kasse.get(id) ?? 0) + c);
    const stehen = stand.seasonState.kartenStrafenStand ?? {};
    const topf = [...(stehen.topf ?? [])];
    verteileTopf(topf, dazu, stand.teams.map((t) => t.teamId).filter((id) => (getLeagueOf(stand, id) ?? "liga") === liga), f.strafeCent, f.seasonId, f.matchdayId);
    stand = { ...stand, teams: mitKasse(stand, kasse), seasonState: { ...stand.seasonState, kartenStrafenStand: { ...stehen, topf } } };
  }
  return stand;
}

/** Ist mit dieser Antwort der zweite leere Ausgang der Saison erreicht? */
export function wirdZumWechselwunsch(gameState: GameState, teamId: string, f: Extract<EreignisFolge, { art: "bestechung" }>, abAnzahl: number): boolean {
  if (f.antwort < 3) return false;
  const leer = (gameState.seasonState.bestechungsBuch?.faelle ?? []).filter((x) => x.seasonId === f.seasonId && x.teamId === teamId && x.spielerId === f.spielerId && (x.antwort ?? 0) >= 3);
  if (leer.length + 1 < abAnzahl) return false;
  return !(gameState.seasonState.wechselWuensche ?? []).some((w) => w.teamId === teamId && w.playerId === f.spielerId && w.seit != null);
}

export function bucheWechselwunsch(gameState: GameState, teamId: string, playerId: string): GameState {
  const md = gameState.matchdayState?.matchdayId ?? "";
  const andere = (gameState.seasonState.wechselWuensche ?? []).filter((w) => w.teamId !== teamId || w.playerId !== playerId);
  return {
    ...gameState,
    seasonState: { ...gameState.seasonState, wechselWuensche: [...andere, { playerId, teamId, tief: 0, seit: `${gameState.season.id}:${md}`, beschwerde: "bestechung" }] },
    playerMoraleState: gameState.playerMoraleState?.map((m) => (m.playerId === playerId && m.contractIntent !== "refuses_extension" ? { ...m, contractIntent: "considering_exit" as const } : m)),
  };
}
