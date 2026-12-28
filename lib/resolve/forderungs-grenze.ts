/**
 * REGEL FORDERUNGS_GRENZE (28.12.), Chris: „die KI soll nicht über das Zweifache verlangen“. Doku: `docs/regeln/verhandlung.md`; Rechnung in `lib/market/forderungs-obergrenze.ts`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.forderungsGrenze`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_FORDERUNGS_GRENZE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ForderungsGrenze = "alt" | "neu";

export type ForderungsGrenzeWechsel = RegelWechsel<ForderungsGrenze>;

export type ForderungsGrenzeStempel = RegelStempel<ForderungsGrenze>;

export const FORDERUNGS_GRENZE_VORGABE: ForderungsGrenze = "neu";

const kern = definiereRegelStempel<ForderungsGrenze>({
  feld: "forderungsGrenze",
  envName: "OLY_FORDERUNGS_GRENZE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: FORDERUNGS_GRENZE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const forderungsGrenzeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function forderungsGrenzeStempelNachLaden(gameState: RegelStempelQuelle, schalter: ForderungsGrenze = forderungsGrenzeSchalter()): ForderungsGrenzeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.forderungsGrenze`. Rein und idempotent. */
export function stempleForderungsGrenze<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function forderungsGrenzeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ForderungsGrenze {
  return kern.fuer(gameState, matchdayId);
}
