/**
 * HOCKEY-TORWART-REGEL JE SPIELTAG (22.11., docs/design/hockey-torwart-22-11.md).
 *
 * Arbeitsliste 21.11., Welle 4: „Hockey: Torwart-Balance (Puste unter Dauerfeuer oder Gegentor-Abzug), PP-Skala.“
 * Seitdem haelt ein Torwart ueber eine Guete, die zum Teil aus der Hockey-Eignung kommt (Nebenweg neben PARADE),
 * wird unter Dauerfeuer muede und bucht Gegentore halb als erwartete Gegentore (`HK_TW_REGEL` in
 * public/mockups/battle-mode.engine.js). Die alte Regel ("alt": PARADE pur, keine Puste, Tore voll) bleibt als Rueckweg.
 *
 * GEZEIGT = GEBUCHT, AUCH FUER SCHON GEWERTETE SPIELTAGE -- dasselbe Muster wie `climbing-format.ts`: die Arena
 * spielt einen gebuchten Spieltag aus Saat und Kader nach; haette der Motor einfach die Regel gewechselt, liefe ein
 * schon mit der alten Regel gebuchtes Hockey-Spiel in der Wiedergabe mit anderen Paraden und Toren. Deshalb steht die
 * Regel IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.hockeyTorwart`): `wechsel[0]` gilt ab
 * Saisonbeginn, jeder weitere ab seinem Spieltag `ab`; gebuchte Spieltage behalten ihre Regel fuer immer.
 *
 * EINE QUELLE FUER ALLE WEGE: Host, Chromium-Runner und Node-Motor lesen `hockeyTorwartFuer(gameState, matchdayId)`
 * und reichen es im Kader-Umschlag als `formatByDisciplineId.hockey` an den Motor; der Wert steht ausserdem im
 * Eingabe-Hash des Vorlaufs (lib/battle/arena-eingabe-hash.ts).
 *
 * SCHALTER `OLY_HOCKEY_TORWART` (Server; im Browser `NEXT_PUBLIC_OLY_HOCKEY_TORWART`):
 *   nicht gesetzt | "neu" | "an"         neue Regel (Standard seit 22.11.)
 *   "alt" | "aus" | "0" | "false"        ab dem naechsten gewerteten Spieltag wieder die alte Regel;
 *                                        schon mit der neuen Regel gebuchte Spieltage bleiben so.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type HockeyTorwart = "alt" | "neu";

export type HockeyTorwartWechsel = RegelWechsel<HockeyTorwart>;

export type HockeyTorwartStempel = RegelStempel<HockeyTorwart>;

export const HOCKEY_TORWART_VORGABE: HockeyTorwart = "neu";

// Seit 05.12. auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts); Verhalten unveraendert.
const kern = definiereRegelStempel<HockeyTorwart>({
  feld: "hockeyTorwart",
  envName: "OLY_HOCKEY_TORWART",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: HOCKEY_TORWART_VORGABE,
});

/** Das Format, das der Schalter fuer kuenftige Spieltage verlangt. Browser-Variante zuerst, dann Server. */
export const hockeyTorwartSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function hockeyTorwartStempelNachLaden(gameState: RegelStempelQuelle, schalter: HockeyTorwart = hockeyTorwartSchalter()): HockeyTorwartStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** LADE-MIGRATION (save-repository.ts): setzt bzw. ergaenzt `seasonState.hockeyTorwart`. Rein und idempotent. Nur Battle-Spielstaende. */
export function stempleHockeyTorwart<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (letzter Wechsel, dessen Spieltag nicht nach `matchdayId` liegt). */
export function hockeyTorwartFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): HockeyTorwart {
  return kern.fuer(gameState, matchdayId);
}
