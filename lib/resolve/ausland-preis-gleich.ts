/**
 * REGEL AUSLAND_PREIS_GLEICH (28.12.). Doku: `docs/regeln/ausland-direktkauf.md`, Abschnitt „Gleicher Preis“.
 *
 * Chris 28.12.: „Wir hatten doch gesagt, die Regeln gelten für alle, auch im Ausland.“
 *
 *   "neu"  eine KI verlangt von einem Auslandsklub für Stammkräfte und ihre besten sechs denselben Preis wie von einem Liga-Klub
 *   "alt"  wie vorher (höchstens 1,15 × Aufschlag fürs Ausland, ab Platz 7 jedes Angebot)
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandPreisGleich`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLAND_PREIS_GLEICH` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg; laufende Spiele schalten erst beim Saisonwechsel um
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandPreisGleich = "alt" | "neu";

export type AuslandPreisGleichWechsel = RegelWechsel<AuslandPreisGleich>;

export type AuslandPreisGleichStempel = RegelStempel<AuslandPreisGleich>;

export const AUSLAND_PREIS_GLEICH_VORGABE: AuslandPreisGleich = "neu";

const kern = definiereRegelStempel<AuslandPreisGleich>({
  feld: "auslandPreisGleich",
  envName: "OLY_AUSLAND_PREIS_GLEICH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_PREIS_GLEICH_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandPreisGleichSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandPreisGleichStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandPreisGleich = auslandPreisGleichSchalter()): AuslandPreisGleichStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandPreisGleich`. Rein und idempotent. */
export function stempleAuslandPreisGleich<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandPreisGleichFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandPreisGleich {
  return kern.fuer(gameState, matchdayId);
}
