/**
 * REGEL ERST_VERLAENGERN (28.12.). Doku: `docs/regeln/vertrags-mitte.md`, Abschnitt „Erst fragen, dann verkaufen“.
 *
 *   "neu"  eine KI verkauft einen ihrer sechs Wertvollsten mit auslaufendem Vertrag nicht unter Marktwert ins Ausland, solange sie ihm nicht abgesagt hat
 *   "alt"  wie vorher (auslaufender Vertrag: jedes Angebot)
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.erstVerlaengern`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ERST_VERLAENGERN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg; laufende Spiele schalten erst beim Saisonwechsel um
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ErstVerlaengern = "alt" | "neu";

export type ErstVerlaengernWechsel = RegelWechsel<ErstVerlaengern>;

export type ErstVerlaengernStempel = RegelStempel<ErstVerlaengern>;

export const ERST_VERLAENGERN_VORGABE: ErstVerlaengern = "neu";

const kern = definiereRegelStempel<ErstVerlaengern>({
  feld: "erstVerlaengern",
  envName: "OLY_ERST_VERLAENGERN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ERST_VERLAENGERN_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const erstVerlaengernSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function erstVerlaengernStempelNachLaden(gameState: RegelStempelQuelle, schalter: ErstVerlaengern = erstVerlaengernSchalter()): ErstVerlaengernStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.erstVerlaengern`. Rein und idempotent. */
export function stempleErstVerlaengern<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function erstVerlaengernFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ErstVerlaengern {
  return kern.fuer(gameState, matchdayId);
}
