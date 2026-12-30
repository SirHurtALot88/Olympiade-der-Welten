/**
 * REGEL BESTECHUNG (30.12., Doku `docs/regeln/bestechung.md`): skrupellose Spieler bezahlen von sich aus den Schiri.
 * Chris 30.12.: „manchmal Spieler eigenmaechtig versuchen, Schiris zu bestechen“; „bestechen kann manchmal auch im spiel selber passieren“.
 * Die Rechnung liegt in `lib/bestechung/bestechung.ts`. Gelesen in `bestechung-spieltag.ts`.
 *
 * SCHALTER `OLY_BESTECHUNG` (Server): nicht gesetzt | "neu" = neue Regel; "alt" | "aus" = ab dem naechsten gewerteten Spieltag aus.
 * Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem naechsten Saisonwechsel.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Bestechung = "alt" | "neu";

export type BestechungWechsel = RegelWechsel<Bestechung>;

export type BestechungStempel = RegelStempel<Bestechung>;

export const BESTECHUNG_VORGABE: Bestechung = "neu";

const kern = definiereRegelStempel<Bestechung>({
  // Eigenes Feld seit Schritt 3: Spiele, die vorher angelegt wurden, tragen noch "bestechung" (Wirkung aus) und bekommen Wirkung und Brief
  // nie mitten in der Saison.
  feld: "bestechungBrief",
  envName: "OLY_BESTECHUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: BESTECHUNG_VORGABE,
  // Ein laufendes Spiel bekommt die Regel erst ab dem naechsten Saisonwechsel.
  neuErstAbSaisonwechsel: true,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const bestechungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function bestechungStempelNachLaden(gameState: RegelStempelQuelle, schalter: Bestechung = bestechungSchalter()): BestechungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.bestechung`. Rein und idempotent. */
export function stempleBestechung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function bestechungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): Bestechung {
  return kern.fuer(gameState, matchdayId);
}
