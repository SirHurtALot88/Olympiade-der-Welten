/**
 * REGEL KI_DRAFT_LORE (20.12.): KI-Draft lernt von Claude. Anlass (Chris 20.12.): Der Draft-Code soll besser nach Lore picken (Cold Steel Schwertkaempfer, Peaches Succubi, Silver Soldiers Bot-Armee, Hostile Takeover Voidborn/Aliens); Claude-Draft als Vorbild, Messung `scripts/lernmass-draft-claude.ts`. Wirkt nur im Draft, Regel in `lib/ai/organic-squad/draft-story.ts` (W_LORE_UEBER, TEAM_LORE), Doku `docs/regeln/ki-draft-story.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiDraftLore`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_DRAFT_LORE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDraftLore = "alt" | "neu";

export type KiDraftLoreWechsel = RegelWechsel<KiDraftLore>;

export type KiDraftLoreStempel = RegelStempel<KiDraftLore>;

export const KI_DRAFT_LORE_VORGABE: KiDraftLore = "neu";

const kern = definiereRegelStempel<KiDraftLore>({
  feld: "kiDraftLore",
  envName: "OLY_KI_DRAFT_LORE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DRAFT_LORE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDraftLoreSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiDraftLoreStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiDraftLore = kiDraftLoreSchalter()): KiDraftLoreStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiDraftLore`. Rein und idempotent. */
export function stempleKiDraftLore<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiDraftLoreFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiDraftLore {
  return kern.fuer(gameState, matchdayId);
}
