/**
 * REGEL MORAL_ABSAGE (01.01., Doku docs/regeln/menschen.md „Moral und Verlaengern“).
 *
 * Chris 31.12.: „Spieler dann auch wirklich pisst sind und keine Lust haben, ihren Vertrag zu verlaengern“, dazu am 01.01. „moral muesste sich
 * nach vorne hin ja fortschreiben und nicht einfach resetten aber kann sich ueber den saisonwechsel in richtung mitte veraendern“.
 * Rechnung: lib/morale/moral-absage-kern.ts.
 *
 * Neue Spiele ab Saison 1, laufende Spiele ERST AB DEM NAECHSTEN SAISONWECHSEL (nie mitten in der Saison).
 *
 * SCHALTER `OLY_MORAL_ABSAGE` (Server): nicht gesetzt = neu; "alt" | "aus" = ab dem naechsten gewerteten Spieltag wieder alt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MoralAbsage = "alt" | "neu";

export type MoralAbsageWechsel = RegelWechsel<MoralAbsage>;

export type MoralAbsageStempel = RegelStempel<MoralAbsage>;

export const MORAL_ABSAGE_VORGABE: MoralAbsage = "neu";

const kern = definiereRegelStempel<MoralAbsage>({
  feld: "moralAbsage",
  envName: "OLY_MORAL_ABSAGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MORAL_ABSAGE_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const moralAbsageSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function moralAbsageStempelNachLaden(gameState: RegelStempelQuelle, schalter: MoralAbsage = moralAbsageSchalter()): MoralAbsageStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.moralAbsage`. Rein und idempotent. */
export function stempleMoralAbsage<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function moralAbsageFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): MoralAbsage {
  return kern.fuer(gameState, matchdayId);
}
