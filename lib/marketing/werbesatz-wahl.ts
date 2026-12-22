/** Schreibregel des Werbesatzes (Marketing-Seite); die Berechtigung prueft der Schreibweg (`authorizeServerRoomWrite`). */
import type { GameState } from "@/lib/data/olyDataTypes";
import { marketingAktiv, werbeKurveFuer } from "@/lib/marketing/marketing-regel";

export function waehleWerbesatz(
  gameState: GameState,
  teamId: string,
  stufe: number,
): { ok: true; gameState: GameState } | { ok: false; reason: string; meldung: string } {
  if (!marketingAktiv(gameState) || !werbeKurveFuer(gameState)) {
    return { ok: false, reason: "regel_aus", meldung: "Der Werbesatz gilt erst in einem neuen Spiel." };
  }
  if (stufe !== -1 && stufe !== 0 && stufe !== 1) return { ok: false, reason: "unbekannte_stufe", meldung: "Diese Stufe gibt es nicht." };
  return {
    ok: true,
    gameState: { ...gameState, seasonState: { ...gameState.seasonState, marketingSatz: { ...(gameState.seasonState.marketingSatz ?? {}), [teamId]: stufe } } },
  };
}
