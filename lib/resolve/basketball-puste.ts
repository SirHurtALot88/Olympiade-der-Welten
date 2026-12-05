/**
 * BASKETBALL-PUSTE-REGEL JE SPIELTAG (22.11., docs/design/basketball-puste-22-11.md).
 *
 * Arbeitsliste 21.11., Welle 4: „Basketball: Puste; Maru-Fall ST7 (fast null Beteiligung) pruefen.“ Seitdem fuehrt jeder
 * Basketball-Spieler einen Puste-Vorrat (aus AUSDAUER), verbraucht ihn beim Laufen und beim Ballfuehren und wird mit
 * leerer Puste etwas langsamer, schwaecher im Rebound-Gerangel, seltener angespielt und etwas unsicherer im Wurf; dazu
 * kommt ein Beteiligungsboden in der Pass-Lotterie (`BB_PUSTE_KONSTANTE` in public/mockups/battle-mode.engine.js).
 * Die alte Regel ("alt": keine Puste, keine Beteiligungsboden) bleibt als Rueckweg.
 *
 * GEZEIGT = GEBUCHT, AUCH FUER SCHON GEWERTETE SPIELTAGE -- dasselbe Muster wie `hockey-torwart.ts` und `climbing-format.ts`:
 * die Arena spielt einen gebuchten Spieltag aus Saat und Kader nach; haette der Motor einfach die Regel gewechselt, liefe ein
 * schon mit der alten Regel gebuchtes Basketball-Spiel in der Wiedergabe mit anderen Wuerfen und Pass-Zielen. Deshalb steht
 * die Regel IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.basketballPuste`): `wechsel[0]` gilt ab
 * Saisonbeginn, jeder weitere ab seinem Spieltag `ab`; gebuchte Spieltage behalten ihre Regel fuer immer.
 *
 * EINE QUELLE FUER ALLE WEGE: Host, Chromium-Runner und Node-Motor lesen `basketballPusteFuer(gameState, matchdayId)`
 * und reichen es im Kader-Umschlag als `formatByDisciplineId.basketball` an den Motor; der Wert steht ausserdem im
 * Eingabe-Hash des Vorlaufs (lib/battle/arena-eingabe-hash.ts).
 *
 * SCHALTER `OLY_BASKETBALL_PUSTE` (Server; im Browser `NEXT_PUBLIC_OLY_BASKETBALL_PUSTE`):
 *   nicht gesetzt | "neu" | "an"         neue Regel (Standard seit 22.11.)
 *   "alt" | "aus" | "0" | "false"        ab dem naechsten gewerteten Spieltag wieder die alte Regel;
 *                                        schon mit der neuen Regel gebuchte Spieltage bleiben so.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type BasketballPuste = "alt" | "neu";

export type BasketballPusteWechsel = RegelWechsel<BasketballPuste>;

export type BasketballPusteStempel = RegelStempel<BasketballPuste>;

export const BASKETBALL_PUSTE_VORGABE: BasketballPuste = "neu";

// Seit 05.12. auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts); Verhalten unveraendert.
const kern = definiereRegelStempel<BasketballPuste>({
  feld: "basketballPuste",
  envName: "OLY_BASKETBALL_PUSTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: BASKETBALL_PUSTE_VORGABE,
});

/** Das Format, das der Schalter fuer kuenftige Spieltage verlangt. Browser-Variante zuerst, dann Server. */
export const basketballPusteSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function basketballPusteStempelNachLaden(gameState: RegelStempelQuelle, schalter: BasketballPuste = basketballPusteSchalter()): BasketballPusteStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** LADE-MIGRATION (save-repository.ts): setzt bzw. ergaenzt `seasonState.basketballPuste`. Rein und idempotent. Nur Battle-Spielstaende. */
export function stempleBasketballPuste<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (letzter Wechsel, dessen Spieltag nicht nach `matchdayId` liegt). */
export function basketballPusteFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): BasketballPuste {
  return kern.fuer(gameState, matchdayId);
}
