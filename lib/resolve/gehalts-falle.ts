/**
 * REGEL GEHALTS_FALLE (01.01.). TODO: Anlass, Chris-Wortlaut und Doku-Verweis eintragen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.gehaltsFalle`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_GEHALTSFALLE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GehaltsFalle = "alt" | "neu";

export type GehaltsFalleWechsel = RegelWechsel<GehaltsFalle>;

export type GehaltsFalleStempel = RegelStempel<GehaltsFalle>;

export const GEHALTS_FALLE_VORGABE: GehaltsFalle = "neu";

const kern = definiereRegelStempel<GehaltsFalle>({
  feld: "gehaltsFalle",
  envName: "OLY_GEHALTSFALLE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEHALTS_FALLE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gehaltsFalleSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function gehaltsFalleStempelNachLaden(gameState: RegelStempelQuelle, schalter: GehaltsFalle = gehaltsFalleSchalter()): GehaltsFalleStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.gehaltsFalle`. Rein und idempotent. */
export function stempleGehaltsFalle<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function gehaltsFalleFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GehaltsFalle {
  return kern.fuer(gameState, matchdayId);
}
