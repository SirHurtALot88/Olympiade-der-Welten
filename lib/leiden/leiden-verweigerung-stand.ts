/**
 * NUR LESEN: tritt der Spieler an diesem Spieltag wegen eines Leidens nicht an? Eigene kleine Datei ohne schwere Importe, weil die
 * Verfügbarkeit (`getPlayerAvailabilityView`) sie fragt. Geschrieben wird der Stand nur in `leiden-spieltag.ts`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { leidenBehandlungAktivFuer } from "@/lib/resolve/leiden-behandlung";
import { spielerLeidenAktivFuer } from "@/lib/resolve/spieler-leiden";

export function verweigertAmSpieltag(gameState: GameState, playerId: string, teamId: string, matchdayId: string): boolean {
  const stand = gameState.seasonState?.leidenStand;
  if (!stand?.verweigert?.length || stand.seasonId !== gameState.season?.id) return false;
  const eintrag = stand.verweigert.find((v) => v.matchdayId === matchdayId && v.playerId === playerId && v.teamId === teamId);
  if (!eintrag) return false;
  if (!spielerLeidenAktivFuer(gameState, matchdayId) || !leidenBehandlungAktivFuer(gameState, matchdayId)) return false;
  // Die Aufstellung bleibt lösbar: ist der Kader seit der Ankündigung zu klein geworden, tritt der Spieler doch an.
  let kader = 0;
  for (const r of gameState.rosters) if (r.teamId === teamId) kader += 1;
  return kader > eintrag.mindestKader;
}
