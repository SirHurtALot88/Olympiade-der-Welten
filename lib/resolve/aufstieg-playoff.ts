/**
 * REGEL AUFSTIEG_PLAYOFF (19.12., Scheibe AUF1 des Transfer-Gesamtkonzepts, Abschnitt 11e).
 *
 * Anlass (Chris, 18.12. 23:42): „ein kleines Playoff-Element um Aufstieg und Abstieg, damit am Ende der Saison Spannung drin ist“.
 * "neu" = Liga 2 Platz 1-2 steigen fest auf, Liga 1 Platz (N-1)-N fest ab, dazu zwei Playoff-Duelle (Liga 1 Platz N-3 gegen
 * Liga 2 Platz 4, Liga 1 Platz N-2 gegen Liga 2 Platz 3, Best of 3 mit ausgelosten Disziplinen, Rechnung in
 * `lib/season/aufstieg-playoff.ts`). "alt" = bisheriger einfacher Tausch von je 3 Teams (`RELEGATION_COUNT`).
 * Doku: docs/regeln/aufstieg-playoff.md. Ligaregel nur als Stempel, nie dauerhaft im Code (CLAUDE.md).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.aufstiegPlayoff`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUFSTIEG_PLAYOFF` (Server):
 *   nicht gesetzt | "neu" | "an"          neue Regel (Standard), im laufenden Spielstand ab dem naechsten Saisonwechsel
 *   "alt" | "aus" | "0"                   alte Regel, einfacher Tausch von je 3 Teams
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AufstiegPlayoff = "alt" | "neu";

export type AufstiegPlayoffWechsel = RegelWechsel<AufstiegPlayoff>;

export type AufstiegPlayoffStempel = RegelStempel<AufstiegPlayoff>;

/** Standard "neu", seit die Duelle in der Arena spielbar sind (Chris 22.12.: „playoffs auch in der arena sichtbar machen“). */
export const AUFSTIEG_PLAYOFF_VORGABE: AufstiegPlayoff = "neu";

const kern = definiereRegelStempel<AufstiegPlayoff>({
  feld: "aufstiegPlayoff",
  envName: "OLY_AUFSTIEG_PLAYOFF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUFSTIEG_PLAYOFF_VORGABE,
  // Eine Ligaregel gilt nur im Battle-Modus (nur dort gibt es den Liga-Split) und erst ab dem naechsten Saisonwechsel.
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const aufstiegPlayoffSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function aufstiegPlayoffStempelNachLaden(gameState: RegelStempelQuelle, schalter: AufstiegPlayoff = aufstiegPlayoffSchalter()): AufstiegPlayoffStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.aufstiegPlayoff`. Rein und idempotent. */
export function stempleAufstiegPlayoff<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function aufstiegPlayoffFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AufstiegPlayoff {
  return kern.fuer(gameState, matchdayId);
}
