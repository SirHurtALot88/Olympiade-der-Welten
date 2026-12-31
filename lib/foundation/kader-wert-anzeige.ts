/**
 * KADERWERT FÜR DIE ANZEIGE: Summe der gezeigten Marktwerte eines Kaders, dieselbe Rechnung wie die Kopfzeile
 * (`kopf-kennzahlen.ts`). Die Saisonstand-Zeile (`marketValueTotal`) rechnet ohne die Anzeige-Werte des Marktwert-Modells und
 * zeigte beim eigenen Team eine zweite Zahl (312,0 oben, 319,3 unter „Alle Teams“). Reine Anzeige, nichts wird damit gebucht.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { getRosterEntryDisplayMarketValue } from "@/lib/foundation/tabs/season-stand-render-helpers";

/** `null` ohne Marktwert-Modell (alte Spielstände), ohne Kader, ohne Anzeige-Werte oder bei Spannen (fremde Kader): dann gilt die Saisonstand-Zeile. */
export function kaderwertAnzeigeFuer(gameState: GameState, teamId: string): number | null {
  if (!marktwertModellAktivFuer(gameState)) return null;
  const spielerVonId = new Map(gameState.players.map((p) => [p.id, p] as const));
  let summe: number | null = null;
  let mitAnzeige = false;
  for (const eintrag of gameState.rosters) {
    if (eintrag.teamId !== teamId) continue;
    const spieler = spielerVonId.get(eintrag.playerId);
    if (!spieler) continue;
    const a = spieler.marktwertAnzeige;
    // Fremde Kader sind nur als Spanne bekannt: dort bleibt es bei der Saisonstand-Zeile, nie die Summe der Untergrenzen.
    if (a && a.von !== a.bis) return null;
    if (a) mitAnzeige = true;
    const mw = getRosterEntryDisplayMarketValue(eintrag, spieler);
    summe = (summe ?? 0) + (mw != null && Number.isFinite(mw) ? mw : 0);
  }
  return mitAnzeige ? summe : null;
}
