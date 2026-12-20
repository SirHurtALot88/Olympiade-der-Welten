/**
 * REGEL APRON_SCHARF (20.12., Doku `docs/regeln/apron-scharf.md`).
 *
 * Chris 20.12.: Reiche, starke Klubs sollen nicht immer weiter davonziehen; der Ausgleich laeuft ueber den Apron, NICHT ueber Sponsorquoten,
 * ohne harte Deckel, gleiche Regeln fuer alle Klubs. Messung am Rechenmodell (`apron-nachschaerfen.ts`, 40 Saisons, 6 Saaten): nach #2742 (kleine
 * Notreserve) waechst der Abstand der Top-6-Klubs zum Ligamittel ohne Apron um 7 bis 11 %, mit den Linien 1,05/1,20 bleibt in AUR-1 noch +8 %.
 * Neu: Linie 1 = Median x 1,00, Linie 2 = Median x 1,15 (Saetze 0,8/1,6, Deckel, Konjunkturhebel unveraendert). Wirkt nur zusammen mit
 * `apronRegel` = "neu" (sonst gelten die alten Linien 1,20/1,40); `alt` = Linien 1,05/1,20.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.apronScharf`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_APRON_SCHARF` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ApronScharf = "alt" | "neu";

export type ApronScharfWechsel = RegelWechsel<ApronScharf>;

export type ApronScharfStempel = RegelStempel<ApronScharf>;

export const APRON_SCHARF_VORGABE: ApronScharf = "neu";

const kern = definiereRegelStempel<ApronScharf>({
  feld: "apronScharf",
  envName: "OLY_APRON_SCHARF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: APRON_SCHARF_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const apronScharfSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function apronScharfStempelNachLaden(gameState: RegelStempelQuelle, schalter: ApronScharf = apronScharfSchalter()): ApronScharfStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.apronScharf`. Rein und idempotent. */
export function stempleApronScharf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function apronScharfFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ApronScharf {
  return kern.fuer(gameState, matchdayId);
}
