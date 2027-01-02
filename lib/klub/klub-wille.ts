/**
 * KLUBGESPRÄCH: will der Klub den Spieler, und braucht er Wissen über ihn? Nur Zeilen, die im Spiel etwas tun, zählen (Chris, 02.01.).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { interesseStufe } from "@/lib/klub/klub-handel-lesen";
import { ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { getSpieltagsGegnerFuerTeam } from "@/lib/season/mini-dm-pod-schedule";

/** KI: ab „interessiert“ auf der Merkliste. Mensch: er hat ihn selbst auf die Wunschliste gesetzt. */
export function willSpieler(gameState: GameState, teamId: string, playerId: string): boolean {
  return interesseStufe(gameState, teamId, playerId) >= 2 || (gameState.seasonState.transferWishlist ?? []).some((z) => z.teamId === teamId && z.playerId === playerId && !z.ki);
}

/**
 * Der Klub-Name, wenn `playerId` beim nächsten Gegner von `teamId` spielt UND dort in einer der Disziplinen dieses Spiels zum oberen
 * Zehntel der Liga gehört. Genau solche Berichte ändern die Formkarten-Wahl der KI (`gegnerPeak`).
 */
export function gegnerSpitze(gameState: GameState, teamId: string, playerId: string): string | null {
  const dessenTeam = gameState.rosters.find((r) => r.playerId === playerId)?.teamId;
  const matchdayId = gameState.matchdayState?.matchdayId;
  if (!dessenTeam || dessenTeam === teamId || !matchdayId) return null;
  const disziplinen = getSpieltagsGegnerFuerTeam(gameState, teamId, matchdayId).filter((s) => s.gegnerTeamIds.includes(dessenTeam));
  if (!disziplinen.length) return null;
  const ligen = ligaZuordnungDerSaison(gameState);
  const liga = ligen?.[teamId] ?? "alle";
  const imKader = gameState.rosters.filter((r) => (ligen?.[r.teamId] ?? "alle") === liga).map((r) => r.playerId);
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const spitze = disziplinen.some((s) => {
    const werte = imKader.map((id) => spieler.get(id)?.disciplineRatings?.[s.disciplineId] ?? 0).sort((a, b) => b - a);
    return (spieler.get(playerId)?.disciplineRatings?.[s.disciplineId] ?? 0) >= (werte[Math.floor(werte.length / 10)] ?? Number.POSITIVE_INFINITY);
  });
  return spitze ? (gameState.teams.find((t) => t.teamId === dessenTeam)?.name ?? dessenTeam) : null;
}
