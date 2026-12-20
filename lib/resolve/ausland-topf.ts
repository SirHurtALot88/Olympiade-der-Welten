/**
 * REGEL AUSLAND_TOPF (20.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt „Topf folgt den Gehältern“).
 *
 * Chris 20.12.: Der Weltwirtschaftsfaktor gilt für alle 200 Klubs, und die Einnahmen im Ausland folgen wie bei uns den Gehältern („Sponsortopf gleich
 * Gehälter plus Überschuss“), mit derselben weichen Bremse von ±6 % je Saison; wenn es nicht passt, den Reichen etwas weg- und den Armen dazugeben.
 * "alt" = Einnahmen aus Grundwert × Geldkraft × Ruf (hängen nicht an den Gehältern); "neu" = Topf je Auslandsliga = Summe der Ligagehälter (Bremse ±6 %)
 * plus fester Überschuss je Klub (Fans, Marketing) mit der Geldkraft nur schwach gewichtet. Wirkt nur im Battle-Modus und nur auf das Jahr des Saisonwechsels.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandTopf`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLAND_TOPF` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandTopf = "alt" | "neu";

export type AuslandTopfWechsel = RegelWechsel<AuslandTopf>;

export type AuslandTopfStempel = RegelStempel<AuslandTopf>;

export const AUSLAND_TOPF_VORGABE: AuslandTopf = "neu";

const kern = definiereRegelStempel<AuslandTopf>({
  feld: "auslandTopf",
  envName: "OLY_AUSLAND_TOPF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_TOPF_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandTopfSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandTopfStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandTopf = auslandTopfSchalter()): AuslandTopfStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandTopf`. Rein und idempotent. */
export function stempleAuslandTopf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandTopfFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandTopf {
  return kern.fuer(gameState, matchdayId);
}
