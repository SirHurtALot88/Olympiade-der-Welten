/**
 * REGEL GELD_KREISLAUF (20.12., Scheibe W1 des Wirtschaftssystems, Doku `docs/regeln/wirtschaftssystem-welt.md`).
 *
 * Chris 20.12.: „Wieso geben Klubs Spieler an den Pool ab für 36 %? Das geht doch gar nicht. Vertrag ausgelaufen, 0 % kriegt man, 0!“ und
 * „Der Käufer übernimmt den Vertrag ab dem Wechsel“. Kein Geld mehr aus dem Nichts. Drei Dinge hängen an diesem einen Stempel:
 *  1. Abgaben der Auslandsklubs an den freien Pool (Ersetzen, Rückfederung, Notverkauf) bringen 0 statt 36 % Marktwert; wer einen Spieler mit
 *     laufendem Vertrag loswird, zahlt eine Abfindung (`ABFINDUNG_FAKTOR` mal Restgehalt) an niemanden, also eine Senke.
 *  2. Vertragsende ist ablösefrei: 0 statt Verkaufswert (Ausnahme: erster Draft-Vertrag der Saison 1, `istDraftPickFestkonditionen`).
 *  3. Der Käufer übernimmt ab dem Wechsel: beim Verkauf fällt kein Restgehalt mehr an (eine Auflösung bleibt davon unberührt).
 * Gilt für neue Spiele ab Saison 1, für laufende Spielstände ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.geldKreislauf`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_GELD_KREISLAUF` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg: 36 % Marktwert vom Pool, Verkaufswert am Vertragsende, Restgehalt beim Verkauf (alt)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GeldKreislauf = "alt" | "neu";

export type GeldKreislaufWechsel = RegelWechsel<GeldKreislauf>;

export type GeldKreislaufStempel = RegelStempel<GeldKreislauf>;

export const GELD_KREISLAUF_VORGABE: GeldKreislauf = "neu";

const kern = definiereRegelStempel<GeldKreislauf>({
  feld: "geldKreislauf",
  envName: "OLY_GELD_KREISLAUF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GELD_KREISLAUF_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const geldKreislaufSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function geldKreislaufStempelNachLaden(gameState: RegelStempelQuelle, schalter: GeldKreislauf = geldKreislaufSchalter()): GeldKreislaufStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.geldKreislauf`. Rein und idempotent. */
export function stempleGeldKreislauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function geldKreislaufFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GeldKreislauf {
  return kern.fuer(gameState, matchdayId);
}
