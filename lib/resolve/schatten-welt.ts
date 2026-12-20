/**
 * REGEL SCHATTEN_WELT (19.12., Scheibe T1, Doku `docs/regeln/schatten-welt.md`, Konzept `gesamtkonzept.md` Abschnitt 11/11a).
 *
 * Chris 18.12.: vier Auslands-Kontinente mit je 40 Klubs (2 Ligen zu 20), ungleich stark (Aurelien und Solmara stark, Brumeval und Vesperia
 * schwach), die nur mit Zahlen mitlaufen; ihre Spieler kommen aus dem freien Pool, entwickeln sich einmal je Saison, die Klubs fuehren
 * Kasse und Vertraege. 19.12.: "Standard AN, Chris will testen". Diese Scheibe hat KEINE Angebote ans Ausland und keine Anzeige.
 *
 * Der Stempel gilt je Saison; die Welt entsteht und rechnet AM SAISONWECHSEL (Details im Modul `lib/schatten/schatten-spielstand.ts`):
 * neues Spiel ab dem ersten Saisonwechsel, laufender Spielstand ab dem naechsten Saisonwechsel nach dem Einschalten.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.schattenWelt`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCHATTEN_WELT` (Server):
 *   nicht gesetzt | "neu" | "an"      Schatten-Welt an (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg: am naechsten Saisonwechsel wird die Welt aufgeloest, ihre Spieler sind wieder frei
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SchattenWelt = "alt" | "neu";

export type SchattenWeltWechsel = RegelWechsel<SchattenWelt>;

export type SchattenWeltStempel = RegelStempel<SchattenWelt>;

export const SCHATTEN_WELT_VORGABE: SchattenWelt = "neu";

const kern = definiereRegelStempel<SchattenWelt>({
  feld: "schattenWelt",
  envName: "OLY_SCHATTEN_WELT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCHATTEN_WELT_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const schattenWeltSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function schattenWeltStempelNachLaden(gameState: RegelStempelQuelle, schalter: SchattenWelt = schattenWeltSchalter()): SchattenWeltStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.schattenWelt`. Rein und idempotent. */
export function stempleSchattenWelt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function schattenWeltFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SchattenWelt {
  return kern.fuer(gameState, matchdayId);
}
