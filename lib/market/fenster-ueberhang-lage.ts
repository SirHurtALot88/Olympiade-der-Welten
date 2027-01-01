/** FENSTER_UEBERHANG: ist gerade ein Fenster offen, in dem der Kader kurz ueber dem Hoechstkader liegen darf? Ohne Schreibwege (kein Zirkel). */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { fensterUeberhangAktivFuer } from "@/lib/resolve/fenster-ueberhang";

export const FENSTER_UEBERHANG_PLAETZE = 2;

export function ueberhangFensterOffen(gameState: unknown): boolean {
  const gs = gameState as GameState;
  if (!gs?.seasonState || !gs.season || !gs.matchdayState || !fensterUeberhangAktivFuer(gs)) return false;
  return istMittelFensterOffen(gs) || istWechselFensterOffen(gs);
}

export const KADER_UEBERHANG = "kader_ueberhang";

export function kaderUeberhangText(gs: GameState, code: string): string | null {
  if (!code.startsWith(`${KADER_UEBERHANG}:`)) return null;
  const [, teamId, anzahl] = code.split(":");
  const name = gs.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
  return `${name} hat ${anzahl} Spieler zu viel. Erst verkaufen, dann schliesst das Transferfenster.`;
}
