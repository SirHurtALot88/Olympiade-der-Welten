/**
 * REGEL PUSTE_REGEL (18.12.): Puste/Ausdauer-Kern fuer Nicht-Kampf-Disziplinen (Baustein B3, Scheibe A5 des Bauplans
 * `docs/design/bauplan-disziplinen-15-12.md`).
 *
 * ANLASS (Chris, Wettessen 15.12., `docs/design/wettessen-varianten-15-12.md`): „Mehr Ausdauer-Verlust statt Ausscheiden.“
 * Jede Aktion kostet Puste, wer leer ist, macht Pause (kein Ausscheiden, kein Punktabzug). Die Rechnung steht in
 * `lib/resolve/puste-kern.ts`; dieses Modul ist nur der Stempel: ob ein Spieltag mit dem Puste-Kern der Nicht-Kampf-Disziplinen
 * (Wettessen, Climbing, Hockey-Wechsel, Spurt) spielt.
 *
 * ABGRENZUNG: Die schon gebauten Puste-Regeln bleiben, wie sie sind: Basketball (`basketball-puste.ts`, Stempel
 * `basketballPuste`), Hockey (`FELDSPIEL_ART.hockey.puste`), TDM und Zeitfahren. Dieser Stempel schaltet nur den neuen Kern.
 *
 * STANDARD AUS: Ohne Schalter bleibt es bei „alt“ (keine Puste in den Nicht-Kampf-Disziplinen). Die Arena-Motoren lesen den
 * Stempel in dieser Scheibe noch nicht, die Wertung und der Fingerabdruck bewegen sich nicht. Freischalten spaeter mit
 * `OLY_PUSTE=an`, wenn Wettessen bzw. Climbing angeschlossen und abgenommen sind.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.pusteRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel ab Saison 1, laufender Spielstand erst ab dem naechsten Saisonwechsel.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_PUSTE` (nur Server, kein Browser-Wert noetig, solange nur der Host rechnet):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   keine Puste (Standard)
 *   "neu" | "an"                                    Puste-Kern aktiv
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type PusteRegel = "alt" | "neu";

export type PusteRegelWechsel = RegelWechsel<PusteRegel>;

export type PusteRegelStempel = RegelStempel<PusteRegel>;

/** Standard aus (18.12.): bis zur Abnahme bleibt alles wie heute. */
export const PUSTE_REGEL_VORGABE: PusteRegel = "alt";

const kern = definiereRegelStempel<PusteRegel>({
  feld: "pusteRegel",
  envName: "OLY_PUSTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: PUSTE_REGEL_VORGABE,
  // Laufender Spielstand: erst ab dem naechsten Saisonwechsel (Regel-Stempel-Muster, CLAUDE.md).
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const pusteRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function pusteRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: PusteRegel = pusteRegelSchalter()): PusteRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.pusteRegel`. Rein und idempotent. */
export function stemplePusteRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function pusteRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): PusteRegel {
  return kern.fuer(gameState, matchdayId);
}

/** Ob ein Spieltag mit dem Puste-Kern der Nicht-Kampf-Disziplinen spielt (EINE Stelle, die ein Motor spaeter liest). */
export function pusteKernAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return kern.fuer(gameState, matchdayId) === "neu";
}
