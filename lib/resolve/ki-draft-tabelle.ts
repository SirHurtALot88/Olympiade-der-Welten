/**
 * REGEL KI_DRAFT_TABELLE (20.12.). TODO: Anlass, Chris-Wortlaut und Doku-Verweis eintragen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiDraftTabelle`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_DRAFT_TABELLE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDraftTabelle = "alt" | "neu";

export type KiDraftTabelleWechsel = RegelWechsel<KiDraftTabelle>;

export type KiDraftTabelleStempel = RegelStempel<KiDraftTabelle>;

export const KI_DRAFT_TABELLE_VORGABE: KiDraftTabelle = "neu";

const kern = definiereRegelStempel<KiDraftTabelle>({
  feld: "kiDraftTabelle",
  envName: "OLY_KI_DRAFT_TABELLE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DRAFT_TABELLE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDraftTabelleSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiDraftTabelleStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiDraftTabelle = kiDraftTabelleSchalter()): KiDraftTabelleStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiDraftTabelle`. Rein und idempotent. */
export function stempleKiDraftTabelle<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiDraftTabelleFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiDraftTabelle {
  return kern.fuer(gameState, matchdayId);
}
