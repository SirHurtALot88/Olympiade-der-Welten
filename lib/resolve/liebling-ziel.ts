/**
 * REGEL LIEBLING_ZIEL (24.12., Doku `docs/regeln/liebling-ziel.md`): das Vorstandsziel zum Lieblingsspieler ist „Vertrag verlängern“, nicht „bis
 * Saisonende halten“ (Chris: „bis zum saisonende bleibt er regulär ja sowieso“).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.lieblingZiel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_LIEBLING_ZIEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LieblingZiel = "alt" | "neu";

export type LieblingZielWechsel = RegelWechsel<LieblingZiel>;

export type LieblingZielStempel = RegelStempel<LieblingZiel>;

export const LIEBLING_ZIEL_VORGABE: LieblingZiel = "neu";

const kern = definiereRegelStempel<LieblingZiel>({
  feld: "lieblingZiel",
  envName: "OLY_LIEBLING_ZIEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LIEBLING_ZIEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const lieblingZielSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function lieblingZielStempelNachLaden(gameState: RegelStempelQuelle, schalter: LieblingZiel = lieblingZielSchalter()): LieblingZielStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.lieblingZiel`. Rein und idempotent. */
export function stempleLieblingZiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags. */
export function lieblingZielFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): LieblingZiel {
  return kern.fuer(gameState, matchdayId);
}
