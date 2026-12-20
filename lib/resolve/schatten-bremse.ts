/**
 * REGEL SCHATTEN_BREMSE (20.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt „Geld als Bremse“).
 *
 * Chris 20.12.: „Keine harten Deckel.“ Die Kappe der Top-6-Staerke der Auslandsklubs an unser bestes Team (1,1 / 0,8) faellt weg; das
 * Geld bremst (Gehalt gegen Einnahmen, Handgeld gegen Kasse). Starke Klubs fuellen ihren Kader bis etwa 14 bis 15 auf, wenn das Geld reicht,
 * damit Pufferplaetze fuer spontane Kaeufe bleiben (Hoechstkader 16 wie bei unseren Teams).
 * "alt" = Kappe und Kader 14/12 wie bisher; "neu" = Geld als Bremse. Wirkt nur im Battle-Modus und nur auf die Welt am Saisonwechsel und bei Kaeufen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.schattenBremse`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCHATTEN_BREMSE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SchattenBremse = "alt" | "neu";

export type SchattenBremseWechsel = RegelWechsel<SchattenBremse>;

export type SchattenBremseStempel = RegelStempel<SchattenBremse>;

export const SCHATTEN_BREMSE_VORGABE: SchattenBremse = "neu";

const kern = definiereRegelStempel<SchattenBremse>({
  feld: "schattenBremse",
  envName: "OLY_SCHATTEN_BREMSE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCHATTEN_BREMSE_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const schattenBremseSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function schattenBremseStempelNachLaden(gameState: RegelStempelQuelle, schalter: SchattenBremse = schattenBremseSchalter()): SchattenBremseStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.schattenBremse`. Rein und idempotent. */
export function stempleSchattenBremse<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function schattenBremseFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SchattenBremse {
  return kern.fuer(gameState, matchdayId);
}
