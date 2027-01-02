/** FENSTER_UEBERHANG: ist gerade ein Fenster offen, in dem der Kader kurz ueber dem Hoechstkader liegen darf? Ohne Schreibwege (kein Zirkel). */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { fensterUeberhangAktivFuer } from "@/lib/resolve/fenster-ueberhang";
import { kalenderFuer } from "@/lib/season/saison-kalender";

export const FENSTER_UEBERHANG_PLAETZE = 2;

export function ueberhangFensterOffen(gameState: unknown): boolean {
  const gs = gameState as GameState;
  if (!gs?.seasonState || !gs.season || !gs.matchdayState || !fensterUeberhangAktivFuer(gs)) return false;
  // Mit Kalender endet der Ueberhang mit der Winterpause (02.01.): danach kaeme man sonst bis zum Anpfiff wieder ueber den Hoechstkader.
  if (istMittelFensterOffen(gs)) return kalenderFuer(gs)?.aktuell.art !== "spieltag";
  return istWechselFensterOffen(gs);
}

export const KADER_UEBERHANG = "kader_ueberhang";

export function kaderUeberhangText(gs: GameState, code: string): string | null {
  if (!code.startsWith(`${KADER_UEBERHANG}:`)) return null;
  const [, teamId, anzahl] = code.split(":");
  const name = gs.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
  return `${name} hat ${anzahl} Spieler zu viel im Kader (erlaubt sind 16, dazu 2 Plätze für Spieler bis 23). Erst verkaufen oder einen Vertrag auflösen, dann schließt das Transferfenster.`;
}
