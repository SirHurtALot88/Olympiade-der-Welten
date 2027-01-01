/**
 * REGEL KI_DRAFT_BANK (01.01.). TODO: Anlass, Chris-Wortlaut und Doku-Verweis eintragen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiDraftBank`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_DRAFT_BANK` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDraftBank = "alt" | "neu";

export type KiDraftBankWechsel = RegelWechsel<KiDraftBank>;

export type KiDraftBankStempel = RegelStempel<KiDraftBank>;

export const KI_DRAFT_BANK_VORGABE: KiDraftBank = "neu";

const kern = definiereRegelStempel<KiDraftBank>({
  feld: "kiDraftBank",
  envName: "OLY_KI_DRAFT_BANK",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DRAFT_BANK_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDraftBankSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiDraftBankStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiDraftBank = kiDraftBankSchalter()): KiDraftBankStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiDraftBank`. Rein und idempotent. */
export function stempleKiDraftBank<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiDraftBankFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiDraftBank {
  return kern.fuer(gameState, matchdayId);
}
