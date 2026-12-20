/**
 * REGEL WELT_BOERSE (20.12.): Der Weltwirtschaftsfaktor ist DIE Stellschraube fuer das Vermoegen der Welt (Kasse + Marktwerte + Anlagen).
 * Chris 20.12.: „Die Weltwirtschaft sinkt um 10 %, wenn der Faktor 0,9 ist, um 20 % bei 0,8, und bei 1,24 steigt sie um 24 %; alle haben mehr oder
 * weniger Geld … die Inflation ist da, aber nur leicht.“ Vier Bausteine (Boersen-Wuerfel, Fans/Marketing voll am Faktor, Marktwerte folgen dem
 * Faktor, unscharfer Ausblick) plus ein leichter Angriff der Vorstaende: `lib/season/welt-boerse.ts`, `docs/regeln/welt-boerse.md`.
 *
 * Gilt erst ab dem NAECHSTEN Saisonwechsel (`neuErstAbSaisonwechsel`): ein laufender Spielstand wuerfelt in dieser Saison nicht um. Die Uebergaenge
 * (Marktwerte am Saisonende, Faktor-Fenster beim Saisonwechsel) lesen `weltBoerseUebergangAktiv()`, weil genau dieser Wert zum Stempel der
 * Folgesaison wird; waehrend der Saison fragt jede Stelle `weltBoerseFuer(gameState)`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.weltBoerse`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_WELT_BOERSE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WeltBoerse = "alt" | "neu";

export type WeltBoerseWechsel = RegelWechsel<WeltBoerse>;

export type WeltBoerseStempel = RegelStempel<WeltBoerse>;

export const WELT_BOERSE_VORGABE: WeltBoerse = "neu";

const kern = definiereRegelStempel<WeltBoerse>({
  feld: "weltBoerse",
  envName: "OLY_WELT_BOERSE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WELT_BOERSE_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const weltBoerseSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function weltBoerseStempelNachLaden(gameState: RegelStempelQuelle, schalter: WeltBoerse = weltBoerseSchalter()): WeltBoerseStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.weltBoerse`. Rein und idempotent. */
export function stempleWeltBoerse<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function weltBoerseFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): WeltBoerse {
  return kern.fuer(gameState, matchdayId);
}

/**
 * Gilt die Regel fuer den Uebergang in die naechste Saison (Marktwerte am Saisonende, Faktor-Fenster beim Saisonwechsel)? Das ist der Wert, den der
 * Stempel der Folgesaison aus dem Schalter bekommt; ohne Rueckweg-Schalter also immer an, mit `OLY_WELT_BOERSE=alt` aus (Rueckweg wirkt am naechsten Wechsel).
 */
export function weltBoerseUebergangAktiv(): boolean {
  return weltBoerseSchalter() === "neu";
}
