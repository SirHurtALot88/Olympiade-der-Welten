/**
 * REGEL CLIMBING_WERTUNG (01.01., docs/regeln/abnahme-arena.md "Mauersturm"). Nur der Mauersturm liest sie.
 *
 * Chris, 01.01.: gute Spieler sollen in jeder Disziplin verlässlich die hohen Punkte bekommen; jede Rolle (Kletterer und
 * Werfer) ist bei den Punkten gleichberechtigt und muss bei überragender Leistung 5 Spielerpunkte erreichen können.
 *
 *   "neu"  Rangfolge nach dem abgestimmten Wert (`msWert`, 64-11), Punkte je Läufer absolut statt Rang im eigenen Duell.
 *   "alt"  Rangfolge "Höhe + 3 x Treffer + Halten" (kam mit der Bühne #3845 versehentlich in die Wertung), Rangpunkte N..1.
 *
 * SCHALTER `OLY_CLIMBING_WERTUNG` (Server): nicht gesetzt = "neu"; "alt"/"aus" ab dem nächsten gewerteten Spieltag.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ClimbingWertung = "alt" | "neu";

export type ClimbingWertungWechsel = RegelWechsel<ClimbingWertung>;

export type ClimbingWertungStempel = RegelStempel<ClimbingWertung>;

export const CLIMBING_WERTUNG_VORGABE: ClimbingWertung = "neu";

const kern = definiereRegelStempel<ClimbingWertung>({
  feld: "climbingWertung",
  envName: "OLY_CLIMBING_WERTUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: CLIMBING_WERTUNG_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const climbingWertungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function climbingWertungStempelNachLaden(gameState: RegelStempelQuelle, schalter: ClimbingWertung = climbingWertungSchalter()): ClimbingWertungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.climbingWertung`. Rein und idempotent. */
export function stempleClimbingWertung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function climbingWertungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ClimbingWertung {
  return kern.fuer(gameState, matchdayId);
}
