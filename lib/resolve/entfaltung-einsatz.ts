/**
 * REGEL ENTFALTUNG_EINSATZ (20.12., Doku `docs/design/entfaltung-einsatz-20-12.md`).
 *
 * Chris 20.12.: starke Teams holen gern sehr starke Nachwuchsspieler, die billig sind und viel Potenzial haben; spielen die kaum, trainieren sie sogar
 * mehr und werden noch besser. Es muss eine Balance bleiben: Spieler sollen nicht nur durch Training, sondern auch durch Spiele besser werden.
 * Heute haengt die Entfaltung (`lib/training/entwicklung-alter.ts`, ab "neu6") nicht an Einsaetzen: ein Talent auf der Bank waechst so schnell wie eines, das spielt.
 * "neu": die Entfaltung ist zu 60 % fest und zu 40 % an die EINSATZQUOTE der Saison gebunden (Spieltage mit Einsatz / trainierte Spieltage), auf das Liga-Mittel
 * der Quote geeicht. Keine harten Deckel; ein Spieler ohne Einsatz waechst weiter, nur langsamer. Wirkt nur mit dem Entwicklungs-Stempel "neu6"/"neu7" und Lebenslauf.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.entfaltungEinsatz`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ENTFALTUNG_EINSATZ` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type EntfaltungEinsatz = "alt" | "neu";

export type EntfaltungEinsatzWechsel = RegelWechsel<EntfaltungEinsatz>;

export type EntfaltungEinsatzStempel = RegelStempel<EntfaltungEinsatz>;

export const ENTFALTUNG_EINSATZ_VORGABE: EntfaltungEinsatz = "neu";

const kern = definiereRegelStempel<EntfaltungEinsatz>({
  feld: "entfaltungEinsatz",
  envName: "OLY_ENTFALTUNG_EINSATZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ENTFALTUNG_EINSATZ_VORGABE,
  // Laufender Spielstand erst ab dem naechsten Saisonwechsel (CLAUDE.md, Regel-Stempel-Muster); neues Spiel ab Saison 1.
  neuErstAbSaisonwechsel: true,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const entfaltungEinsatzSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function entfaltungEinsatzStempelNachLaden(gameState: RegelStempelQuelle, schalter: EntfaltungEinsatz = entfaltungEinsatzSchalter()): EntfaltungEinsatzStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.entfaltungEinsatz`. Rein und idempotent. */
export function stempleEntfaltungEinsatz<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function entfaltungEinsatzFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): EntfaltungEinsatz {
  return kern.fuer(gameState, matchdayId);
}
