/**
 * REGEL KAEUFER_VERFUEGBARKEIT (19.12., Scheibe KB1b): Verfügbarkeit der Spieler, Ersatz-Deckel, Gelegenheitskauf und Abgabedruck der Käufer-Bewertung
 * der KI-Teams (Konzept `gesamtkonzept.md` Abschnitt 8c, Chris 18.12. 23:19 und 23:24; Doku `docs/regeln/kaeufer-gebot.md`). Wirkt nur mit dem Stempel
 * `kaeuferGebot` neu UND `OLY_VERHANDLUNG=neu` (`kaeuferVerfuegbarkeitAktiv`).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kaeuferVerfuegbarkeit`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KAEUFER_VERFUEGBARKEIT` (Server):
 *   "neu" | "an"                      neue Regel
 *   nicht gesetzt                     neue Regel (Standard neu seit 19.12.)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel (KB1a bleibt, wie es ist)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaeuferVerfuegbarkeit = "alt" | "neu";

export type KaeuferVerfuegbarkeitWechsel = RegelWechsel<KaeuferVerfuegbarkeit>;

export type KaeuferVerfuegbarkeitStempel = RegelStempel<KaeuferVerfuegbarkeit>;

export const KAEUFER_VERFUEGBARKEIT_VORGABE: KaeuferVerfuegbarkeit = "neu";

const kern = definiereRegelStempel<KaeuferVerfuegbarkeit>({
  feld: "kaeuferVerfuegbarkeit",
  envName: "OLY_KAEUFER_VERFUEGBARKEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAEUFER_VERFUEGBARKEIT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaeuferVerfuegbarkeitSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kaeuferVerfuegbarkeitStempelNachLaden(gameState: RegelStempelQuelle, schalter: KaeuferVerfuegbarkeit = kaeuferVerfuegbarkeitSchalter()): KaeuferVerfuegbarkeitStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kaeuferVerfuegbarkeit`. Rein und idempotent. */
export function stempleKaeuferVerfuegbarkeit<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kaeuferVerfuegbarkeitFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KaeuferVerfuegbarkeit {
  return kern.fuer(gameState, matchdayId);
}
