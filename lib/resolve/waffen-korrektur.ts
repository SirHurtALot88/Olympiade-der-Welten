/**
 * REGEL WAFFEN_KORREKTUR (31.12.). Skills sollen zur Waffe passen; bei 101 Figuren widersprach die Waffe im Kampf dem Porträt.
 * Die Korrekturen stehen in `data/generated/kampfrollen.json`, Schlüssel "korrektur". Die Kampfart geht in die Wertung der
 * Kampf-Disziplinen ein, darum gilt sie für laufende Spielstände erst ab dem nächsten Saisonwechsel.
 * Doku: docs/regeln/spieler-werkstatt.md, „Kampfart“.
 *
 * SCHALTER `OLY_WAFFEN_KORREKTUR` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alten Waffen
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WaffenKorrektur = "alt" | "neu";

export type WaffenKorrekturWechsel = RegelWechsel<WaffenKorrektur>;

export type WaffenKorrekturStempel = RegelStempel<WaffenKorrektur>;

export const WAFFEN_KORREKTUR_VORGABE: WaffenKorrektur = "neu";

const kern = definiereRegelStempel<WaffenKorrektur>({
  feld: "waffenKorrektur",
  envName: "OLY_WAFFEN_KORREKTUR",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WAFFEN_KORREKTUR_VORGABE,
  neuErstAbSaisonwechsel: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  nurBattle: false,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const waffenKorrekturSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function waffenKorrekturStempelNachLaden(gameState: RegelStempelQuelle, schalter: WaffenKorrektur = waffenKorrekturSchalter()): WaffenKorrekturStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.waffenKorrektur`. Rein und idempotent. */
export function stempleWaffenKorrektur<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function waffenKorrekturFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): WaffenKorrektur {
  return kern.fuer(gameState, matchdayId);
}
