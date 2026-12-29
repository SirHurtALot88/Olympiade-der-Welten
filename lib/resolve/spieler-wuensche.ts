/**
 * REGEL SPIELER_WUENSCHE (29.12.). Wünsche am Verhandlungstisch, Doku `docs/regeln/spieler-wuensche.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.spielerWuensche`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SPIELER_WUENSCHE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SpielerWuensche = "alt" | "neu";

export type SpielerWuenscheWechsel = RegelWechsel<SpielerWuensche>;

export type SpielerWuenscheStempel = RegelStempel<SpielerWuensche>;

export const SPIELER_WUENSCHE_VORGABE: SpielerWuensche = "neu";

const kern = definiereRegelStempel<SpielerWuensche>({
  feld: "spielerWuensche",
  envName: "OLY_SPIELER_WUENSCHE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPIELER_WUENSCHE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spielerWuenscheSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function spielerWuenscheStempelNachLaden(gameState: RegelStempelQuelle, schalter: SpielerWuensche = spielerWuenscheSchalter()): SpielerWuenscheStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.spielerWuensche`. Rein und idempotent. */
export function stempleSpielerWuensche<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function spielerWuenscheFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SpielerWuensche {
  return kern.fuer(gameState, matchdayId);
}
