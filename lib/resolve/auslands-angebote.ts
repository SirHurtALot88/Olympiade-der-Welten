/**
 * REGEL AUSLANDS_ANGEBOTE (19.12., Schatten-Welt T5 bis T7). Anlass: Chris wollte, dass die Auslandsklubs Spieler unserer Teams kaufen
 * wollen und untereinander handeln (Brainstorm 18.12., `docs/regeln/schatten-welt.md`). Nur mit Stempel `schattenWelt` und
 * `transferMitte`; das Angebot ist eine Vormerkung und wird im Verkaufsfenster zur Saisonmitte ausgefuehrt.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandsAngebote`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLANDS_ANGEBOTE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandsAngebote = "alt" | "neu";

export type AuslandsAngeboteWechsel = RegelWechsel<AuslandsAngebote>;

export type AuslandsAngeboteStempel = RegelStempel<AuslandsAngebote>;

export const AUSLANDS_ANGEBOTE_VORGABE: AuslandsAngebote = "neu";

const kern = definiereRegelStempel<AuslandsAngebote>({
  feld: "auslandsAngebote",
  envName: "OLY_AUSLANDS_ANGEBOTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLANDS_ANGEBOTE_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandsAngeboteSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandsAngeboteStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandsAngebote = auslandsAngeboteSchalter()): AuslandsAngeboteStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandsAngebote`. Rein und idempotent. */
export function stempleAuslandsAngebote<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandsAngeboteFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandsAngebote {
  return kern.fuer(gameState, matchdayId);
}
