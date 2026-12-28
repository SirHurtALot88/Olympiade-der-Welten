/**
 * REGEL AUSLAND_ENTWICKLUNG (28.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt „Ausland entwickelt wie unsere Kader“).
 *
 * Chris, 28.12.: "Wir hatten doch gesagt, die Regeln gelten für alle, auch im Ausland." Befund: gleich alte Spieler wurden im Ausland in jedem Alter besser als in unseren Kadern.
 * "neu": Auslandsklubs trainieren am Kader geeicht und tragen denselben Grundabbau; "alt": die bisherige Pauschale. Gerechnet wird nur am Saisonende, deshalb wirkt die Regel
 * in einem laufenden Spiel erstmals beim naechsten Saisonwechsel.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandEntwicklung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLAND_ENTWICKLUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandEntwicklung = "alt" | "neu";

export type AuslandEntwicklungWechsel = RegelWechsel<AuslandEntwicklung>;

export type AuslandEntwicklungStempel = RegelStempel<AuslandEntwicklung>;

export const AUSLAND_ENTWICKLUNG_VORGABE: AuslandEntwicklung = "neu";

const kern = definiereRegelStempel<AuslandEntwicklung>({
  feld: "auslandEntwicklung",
  envName: "OLY_AUSLAND_ENTWICKLUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_ENTWICKLUNG_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandEntwicklungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandEntwicklungStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandEntwicklung = auslandEntwicklungSchalter()): AuslandEntwicklungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandEntwicklung`. Rein und idempotent. */
export function stempleAuslandEntwicklung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandEntwicklungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandEntwicklung {
  return kern.fuer(gameState, matchdayId);
}
