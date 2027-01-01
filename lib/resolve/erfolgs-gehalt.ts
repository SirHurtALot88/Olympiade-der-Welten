/**
 * REGEL ERFOLGS_GEHALT (01.01.). TODO: Anlass, Chris-Wortlaut und Doku-Verweis eintragen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.erfolgsGehalt`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ERFOLGSGEHALT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ErfolgsGehalt = "alt" | "neu";

export type ErfolgsGehaltWechsel = RegelWechsel<ErfolgsGehalt>;

export type ErfolgsGehaltStempel = RegelStempel<ErfolgsGehalt>;

export const ERFOLGS_GEHALT_VORGABE: ErfolgsGehalt = "neu";

const kern = definiereRegelStempel<ErfolgsGehalt>({
  feld: "erfolgsGehalt",
  envName: "OLY_ERFOLGSGEHALT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ERFOLGS_GEHALT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const erfolgsGehaltSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function erfolgsGehaltStempelNachLaden(gameState: RegelStempelQuelle, schalter: ErfolgsGehalt = erfolgsGehaltSchalter()): ErfolgsGehaltStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.erfolgsGehalt`. Rein und idempotent. */
export function stempleErfolgsGehalt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function erfolgsGehaltFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ErfolgsGehalt {
  return kern.fuer(gameState, matchdayId);
}
