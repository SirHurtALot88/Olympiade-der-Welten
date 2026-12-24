/**
 * MERKLISTE IM DRAFT: die Reihenfolge (24.12.). Rein, ohne Schreiben.
 *
 * Gemerkt ist, was den ★ trägt (`lib/merkliste/spieler-favoriten.ts`). Die eigene Reihenfolge des Drafts liegt je Team im
 * Draft-Zustand (`wunschReihenfolge`); neu gemerkte Spieler hängen hinten an, in der Reihenfolge der Wunschliste (`priorityRank`).
 */
import type { GameState, LigaDraftTeamZustand } from "@/lib/data/olyDataTypes";
import { leseFavoritenIds } from "@/lib/merkliste/spieler-favoriten";
import { getWishlistEntryPriorityRank } from "@/lib/scouting/scouting-wishlist-slots";

export function wunschReihenfolge(gameState: GameState, teamId: string, gespeichert?: readonly string[] | null): string[] {
  const gemerkt = leseFavoritenIds(gameState, { teamId });
  const nachRang = (gameState.seasonState.transferWishlist ?? [])
    .filter((eintrag) => eintrag.teamId === teamId && !eintrag.ki)
    .sort((a, b) => getWishlistEntryPriorityRank(a) - getWishlistEntryPriorityRank(b))
    .map((eintrag) => eintrag.playerId);
  return [...new Set([...(gespeichert ?? []), ...nachRang, ...gemerkt])].filter((id) => gemerkt.has(id));
}

/** Läuft für dieses Team der Draft am Stück mit Merkliste? „Fertig“, Überspringen oder Auto-Pick beenden ihn. */
export function wunschLaeuft(team: LigaDraftTeamZustand | null | undefined): boolean {
  return Boolean(team && team.art === "mensch" && team.wunschLauf?.an && team.status === "aktiv" && !team.autoPick);
}
