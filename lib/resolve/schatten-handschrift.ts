/**
 * REGEL SCHATTEN_HANDSCHRIFT (20.12., Doku `docs/regeln/schatten-welt.md` Abschnitt „Handschrift“).
 *
 * Chris 20.12.: Die 160 Auslandsklubs sollen mehr Identität haben (Power/Speed/Mental/Social, was sie wollen, wen sie gern und ungern
 * nehmen), "keine Vorgaben, die dann nicht aufgehen": weiche Vorliebe beim Einkauf, nie eine Sperre; wer nirgends passt, kommt trotzdem unter.
 * Wirkt nur im Einkauf der Schatten-Welt am Saisonwechsel (Erstverteilung, Auffüllen, Aufrüsten); nichts davon berührt unsere Ligen oder Wertung.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.schattenHandschrift`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCHATTEN_HANDSCHRIFT` (Server):
 *   nicht gesetzt | "neu" | "an"      Handschrift an (Standard)
 *   "alt" | "aus" | "0" | "false"     Rückweg: der Einkauf der Auslandsklubs wählt wie vorher (ohne Vorliebe), ab dem nächsten Saisonwechsel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SchattenHandschrift = "alt" | "neu";

export type SchattenHandschriftWechsel = RegelWechsel<SchattenHandschrift>;

export type SchattenHandschriftStempel = RegelStempel<SchattenHandschrift>;

export const SCHATTEN_HANDSCHRIFT_VORGABE: SchattenHandschrift = "neu";

const kern = definiereRegelStempel<SchattenHandschrift>({
  feld: "schattenHandschrift",
  envName: "OLY_SCHATTEN_HANDSCHRIFT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCHATTEN_HANDSCHRIFT_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const schattenHandschriftSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function schattenHandschriftStempelNachLaden(gameState: RegelStempelQuelle, schalter: SchattenHandschrift = schattenHandschriftSchalter()): SchattenHandschriftStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.schattenHandschrift`. Rein und idempotent. */
export function stempleSchattenHandschrift<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function schattenHandschriftFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SchattenHandschrift {
  return kern.fuer(gameState, matchdayId);
}
