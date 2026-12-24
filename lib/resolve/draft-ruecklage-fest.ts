/**
 * REGEL DRAFT_RUECKLAGE_FEST (24.12.): im Startdraft steht die Ruecklage fest auf „Normal“. Anlass und Wortlaut: `docs/regeln/start-ziele.md`,
 * Wirkung: `lib/finance/draft-ruecklage.ts`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.draftRuecklageFest`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_DRAFT_RUECKLAGE_FEST` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftRuecklageFest = "alt" | "neu";

export type DraftRuecklageFestWechsel = RegelWechsel<DraftRuecklageFest>;

export type DraftRuecklageFestStempel = RegelStempel<DraftRuecklageFest>;

export const DRAFT_RUECKLAGE_FEST_VORGABE: DraftRuecklageFest = "neu";

const kern = definiereRegelStempel<DraftRuecklageFest>({
  feld: "draftRuecklageFest",
  envName: "OLY_DRAFT_RUECKLAGE_FEST",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_RUECKLAGE_FEST_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftRuecklageFestSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function draftRuecklageFestStempelNachLaden(gameState: RegelStempelQuelle, schalter: DraftRuecklageFest = draftRuecklageFestSchalter()): DraftRuecklageFestStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.draftRuecklageFest`. Rein und idempotent. */
export function stempleDraftRuecklageFest<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function draftRuecklageFestFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): DraftRuecklageFest {
  return kern.fuer(gameState, matchdayId);
}
