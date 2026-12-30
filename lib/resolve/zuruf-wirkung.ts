/**
 * REGEL ZURUF_WIRKUNG (30.12.). Chris: "hat das spuerbar mal positive und mal negative auswirkungen?" (docs/regeln/eingriffe-zurufe.md). Gilt nur zusammen mit `eingriffeRegel` (neue Spiele).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.zurufWirkung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ZURUF_WIRKUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ZurufWirkung = "alt" | "neu";

export type ZurufWirkungWechsel = RegelWechsel<ZurufWirkung>;

export type ZurufWirkungStempel = RegelStempel<ZurufWirkung>;

export const ZURUF_WIRKUNG_VORGABE: ZurufWirkung = "neu";

const kern = definiereRegelStempel<ZurufWirkung>({
  feld: "zurufWirkung",
  envName: "OLY_ZURUF_WIRKUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZURUF_WIRKUNG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zurufWirkungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function zurufWirkungStempelNachLaden(gameState: RegelStempelQuelle, schalter: ZurufWirkung = zurufWirkungSchalter()): ZurufWirkungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.zurufWirkung`. Rein und idempotent. */
export function stempleZurufWirkung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function zurufWirkungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ZurufWirkung {
  return kern.fuer(gameState, matchdayId);
}
