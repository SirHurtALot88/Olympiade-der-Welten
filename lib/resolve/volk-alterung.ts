/**
 * REGEL VOLK_ALTERUNG (29.12.). Jedes Volk altert etwas anders (Chris 28.12.). Tabelle in lib/alter/volk-alterung.ts, Regeltext docs/regeln/alter-nach-volk.md.
 * Neue Spiele ab Saison 1, laufende Spielstände ab dem nächsten Saisonwechsel; nur Battle-Modus.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.volkAlterung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_VOLK_ALTERUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VolkAlterung = "alt" | "neu";

export type VolkAlterungWechsel = RegelWechsel<VolkAlterung>;

export type VolkAlterungStempel = RegelStempel<VolkAlterung>;

export const VOLK_ALTERUNG_VORGABE: VolkAlterung = "neu";

const kern = definiereRegelStempel<VolkAlterung>({
  feld: "volkAlterung",
  envName: "OLY_VOLK_ALTERUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VOLK_ALTERUNG_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const volkAlterungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function volkAlterungStempelNachLaden(gameState: RegelStempelQuelle, schalter: VolkAlterung = volkAlterungSchalter()): VolkAlterungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.volkAlterung`. Rein und idempotent. */
export function stempleVolkAlterung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function volkAlterungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VolkAlterung {
  return kern.fuer(gameState, matchdayId);
}
