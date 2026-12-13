/**
 * ARENA-KERN (13.12., Schritt P1 der TDM-Benchmark, docs/design/tdm-benchmark-bau-13-12.md und konzept-tdm-benchmark Abschnitt 6/7).
 *
 * Chris am 09.12.: ein gemeinsamer Kampf-Kern fuer alle 20 Disziplinen; neue Mechaniken stehen hinter einem Regel-Stempel mit Rueckweg `=alt`.
 * Dies ist der Sammelstempel der Kern-Bausteine. Er traegt mit P1 nur eines: jedes TDM-Ereignis (`takte[].ereignisse`) bekommt eine
 * Wichtigkeit (1 bis 10) und Etiketten (`tdmEreignisInfo(e)` in arena-engine/82-02). Das ist eine REINE ZUSATZANGABE (liegt in einer WeakMap, nicht
 * am Ereignis): Wertung, Wuerfelaufrufe und Fingerabdruck bleiben unberuehrt. Spaetere Schritte (P2 bis P6, P8) haengen sich an denselben Stempel.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.arenaKern`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Neues Spiel ab Saison 1, laufender Spielstand erst ab dem naechsten Saisonwechsel (`neuErstAbSaisonwechsel`).
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * UMSCHLAG: nur der Rueckweg reist mit (`formatByDisciplineId.arenaKern = "alt"`); ohne Feld rechnet der Motor "neu". So bleiben Umschlag und
 * Eingabe-Hash unter der neuen Regel Zeichen fuer Zeichen die alten. Messhebel im Motor: `window.__arena.arenaKern("alt"|"neu"|null)`.
 *
 * SCHALTER `OLY_ARENA_KERN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel (keine Wichtigkeit, keine Etiketten)
 *   "aus-sofort" | "alt-sofort"       wie "alt" (Notbremsen-Wort; da nichts gewertet wird, ist der Unterschied zur Wirkung ab dem naechsten Spieltag ohne Folgen)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ArenaKern = "alt" | "neu";

export type ArenaKernWechsel = RegelWechsel<ArenaKern>;

export type ArenaKernStempel = RegelStempel<ArenaKern>;

export const ARENA_KERN_VORGABE: ArenaKern = "neu";

const kern = definiereRegelStempel<ArenaKern>({
  feld: "arenaKern",
  envName: "OLY_ARENA_KERN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ARENA_KERN_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster).
  neuErstAbSaisonwechsel: true,
  // Notbremsen-Woerter duerfen nie als "neu" gelesen werden; Wirkung wie "alt" (ab dem naechsten gewerteten Spieltag).
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  // In jedem Spielmodus stempeln (wie gast-rueckfall): Umschlag und Eingabe-Hash lesen die Regel in jedem Modus.
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const arenaKernSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function arenaKernStempelNachLaden(gameState: RegelStempelQuelle, schalter: ArenaKern = arenaKernSchalter()): ArenaKernStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.arenaKern`. Rein und idempotent. */
export function stempleArenaKern<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function arenaKernFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ArenaKern {
  return kern.fuer(gameState, matchdayId);
}

/** Gilt der Kern fuer diesen Spieltag? (EINE Frage fuer Host, Runner, Anzeige und Motor.) */
export function arenaKernAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return arenaKernFuer(gameState, matchdayId) === "neu";
}

/** Umschlag-Teil fuer den Motor: nur der Rueckweg "alt" reist mit, sonst nichts (Umschlag und Hash bleiben unveraendert). */
export function arenaKernUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { arenaKern?: "alt" } {
  return arenaKernAktivFuer(gameState, matchdayId) ? {} : { arenaKern: "alt" };
}
