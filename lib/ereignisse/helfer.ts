/**
 * EREIGNISSE: Lesehelfer ueber den Spielstand fuer alle Kataloge (Spieler, Team, Liga). Eigene Datei, damit die Katalog-Teile keinen Import-Ring mit
 * `katalog.ts` bilden. `katalog.ts` reicht die bisherigen Namen weiter.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { kaderEinesTeams } from "@/lib/marketing/marketing-kontext";

/** Feste, plattformunabhaengige Saat (FNV-1a). */
export function saat(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ---------- Helfer ueber den Spielstand ---------- */

export type KaderSpieler = { id: string; name: string; player: Player };

export function kader(gameState: GameState, teamId: string): KaderSpieler[] {
  return kaderEinesTeams(gameState, teamId).map(({ player }) => ({ id: player.id, name: player.name, player }));
}

export function hatZug(player: Player, zuege: string[]): boolean {
  const alle = [...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map((t) => String(t).toLowerCase().replace(/[^a-z]/g, ""));
  return zuege.some((z) => alle.includes(z));
}

export function moralVon(gameState: GameState, playerId: string): number {
  return gameState.playerMoraleState?.find((m) => m.playerId === playerId)?.morale ?? 50;
}

export function schnittMoral(gameState: GameState, teamId: string): number {
  const k = kader(gameState, teamId);
  if (!k.length) return 50;
  return Math.round(k.reduce((s, p) => s + moralVon(gameState, p.id), 0) / k.length);
}

/** Ergebniszeilen eines Teams an einem Spieltag (1-basiert) der laufenden Saison. */
export function ergebnisseAm(gameState: GameState, teamId: string, spieltag: number) {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  if (!matchdayId) return [];
  const seasonId = gameState.seasonState.seasonId;
  const ids = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.matchdayId === matchdayId).map((r) => r.id));
  return (gameState.seasonState.disciplineResults ?? []).filter((r) => r.teamId === teamId && ids.has(r.matchdayResultId));
}

/** Spieler-Ids, die ein Team an einem Spieltag (1-basiert) aufgestellt hatte; `null`, wenn es keine Aufstellung gibt. */
export function aufgestelltAm(gameState: GameState, teamId: string, spieltag: number): Set<string> | null {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  const seasonId = gameState.seasonState.seasonId;
  const drafts = (gameState.seasonState.lineupDrafts ?? []).filter((d) => d.teamId === teamId && d.seasonId === seasonId && d.matchdayId === matchdayId);
  if (!drafts.length) return null;
  const ids = new Set<string>();
  for (const d of drafts) for (const e of d.entries) ids.add(e.activePlayerId || e.playerId), ids.add(e.playerId);
  return ids;
}

export function teamName(gameState: GameState, teamId: string): string {
  return gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
}

export const c = (betrag: number) => `${betrag.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;
export const kassenKachel = (gameState: GameState, teamId: string) => ({ label: "Kasse heute", wert: c(gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) });

export const STADT = "an die Stadt";
