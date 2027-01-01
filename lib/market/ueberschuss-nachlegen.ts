/** NACHLEGEN (Stempel `kiUeberschussKauf`): eigene Datei, weil sie den Kaufweg (`wechsel-gehalt`) braucht und `ueberschuss-kauf` davon frei bleiben muss. */
import { gehaltOhneKuerzung } from "@/lib/contracts/abstiegs-klausel";
import type { GameState } from "@/lib/data/olyDataTypes";
import { lage } from "@/lib/market/ueberschuss-kauf";
import { mindestGehaltImWechsel } from "@/lib/market/wechsel-gehalt";
import { spielerSagtJa } from "@/lib/wechsel/zwei-ja-spielstand";

/** NACHLEGEN (Chris 01.01.): Gehaltsstufen, mit denen ein Klub einen Spieler ueberzeugt; die erste ist das normale Angebot. */
export const NACHLEGEN_STUFEN = [1.15, 1.3, 1.5] as const;

/**
 * Mit welchem Gehaltsfaktor sagt er Ja? `null` = auch mit Nachlegen nicht. Nachgelegt wird nur, wenn der Ueberschuss den Mehrpreis
 * ueber drei Vertragsjahre traegt. Gerechnet wie beim Angebot (`zweiJaFuerAngebot`).
 */
export function gehaltZumUeberzeugen(gameState: GameState, playerId: string, teamId: string): number | null {
  const roster = gameState.rosters.find((r) => r.playerId === playerId);
  if (!roster) return NACHLEGEN_STUFEN[0];
  const basis = gehaltOhneKuerzung(roster);
  let frei: number | null = null;
  for (const faktor of NACHLEGEN_STUFEN) {
    if (faktor > NACHLEGEN_STUFEN[0]) {
      frei ??= lage(gameState, teamId).ueberschuss;
      if ((faktor - NACHLEGEN_STUFEN[0]) * basis * 3 > frei) break;
    }
    const gehaltNeu = Math.max(mindestGehaltImWechsel(gameState, roster), basis * faktor);
    if (spielerSagtJa(gameState, { playerId, teamId, gehaltNeu, gehaltMarkt: roster.salary ?? 0 })) return faktor;
  }
  return null;
}
