/**
 * REGEL GEMEINSAMER_MARKT (28.12., Doku `docs/regeln/ausland-direktkauf.md`, Abschnitt „Gemeinsamer Markt“).
 *
 * Chris 28.12.: „Wir hatten doch gesagt, die Regeln gelten für alle, auch im Ausland.“
 *
 *   "neu"  zur Saisonmitte kaufen die KI-Klubs NACH den Verkäufen ans Ausland, Liga und Ausland in einer Rechnung; auch ein Auslandsklub wird vor dem ersten
 *          Gebot nach seinem Preis gefragt
 *   "alt"  wie vorher
 *
 * SCHALTER `OLY_GEMEINSAMER_MARKT=alt` (Server). Laufende Spiele schalten erst beim Saisonwechsel um.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GemeinsamerMarkt = "alt" | "neu";

export type GemeinsamerMarktWechsel = RegelWechsel<GemeinsamerMarkt>;

export type GemeinsamerMarktStempel = RegelStempel<GemeinsamerMarkt>;

export const GEMEINSAMER_MARKT_VORGABE: GemeinsamerMarkt = "neu";

const kern = definiereRegelStempel<GemeinsamerMarkt>({
  feld: "gemeinsamerMarkt",
  envName: "OLY_GEMEINSAMER_MARKT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEMEINSAMER_MARKT_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Saisons verlangt. */
export const gemeinsamerMarktSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function gemeinsamerMarktStempelNachLaden(gameState: RegelStempelQuelle, schalter: GemeinsamerMarkt = gemeinsamerMarktSchalter()): GemeinsamerMarktStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.gemeinsamerMarkt`. Rein und idempotent. */
export function stempleGemeinsamerMarkt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function gemeinsamerMarktFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GemeinsamerMarkt {
  return kern.fuer(gameState, matchdayId);
}
