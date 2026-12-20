/**
 * REGEL AUSLANDS_PREIS (20.12., Doku `docs/regeln/schatten-welt.md` Abschnitt „Auslandspreis dynamisch“).
 *
 * Chris 20.12.: Angebote aus dem Ausland sollen nicht pauschal mehr zahlen, sondern dynamisch und realistisch: der Aufschlag haengt vom
 * Marktwert ab (12 → bis ~20 moeglich, 100 → nicht 165, eher hoechstens 110), hoeher nur in Ausnahmen, wenn der Spieler eine Luecke
 * des Kaeufers perfekt fuellt. Wirkt auf neu erzeugte Angebote; bereits gemachte behalten ihren Betrag.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandsPreis`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLANDS_PREIS` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg: Preis = Verkaufswert mal Kontinent-Aufschlag (alt), fuer neue Angebote
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandsPreis = "alt" | "neu";

export type AuslandsPreisWechsel = RegelWechsel<AuslandsPreis>;

export type AuslandsPreisStempel = RegelStempel<AuslandsPreis>;

export const AUSLANDS_PREIS_VORGABE: AuslandsPreis = "neu";

const kern = definiereRegelStempel<AuslandsPreis>({
  feld: "auslandsPreis",
  envName: "OLY_AUSLANDS_PREIS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLANDS_PREIS_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandsPreisSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandsPreisStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandsPreis = auslandsPreisSchalter()): AuslandsPreisStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandsPreis`. Rein und idempotent. */
export function stempleAuslandsPreis<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandsPreisFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandsPreis {
  return kern.fuer(gameState, matchdayId);
}
