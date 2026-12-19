/**
 * REGEL KAEUFER_GEBOT (19.12.). TODO: Anlass, Chris-Wortlaut und Doku-Verweis eintragen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kaeuferGebot`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KAEUFER_GEBOT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard seit 19.12.; wirkt nur zusammen mit OLY_VERHANDLUNG=neu)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaeuferGebot = "alt" | "neu";

export type KaeuferGebotWechsel = RegelWechsel<KaeuferGebot>;

export type KaeuferGebotStempel = RegelStempel<KaeuferGebot>;

export const KAEUFER_GEBOT_VORGABE: KaeuferGebot = "neu";

const kern = definiereRegelStempel<KaeuferGebot>({
  feld: "kaeuferGebot",
  envName: "OLY_KAEUFER_GEBOT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAEUFER_GEBOT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaeuferGebotSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kaeuferGebotStempelNachLaden(gameState: RegelStempelQuelle, schalter: KaeuferGebot = kaeuferGebotSchalter()): KaeuferGebotStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kaeuferGebot`. Rein und idempotent. */
export function stempleKaeuferGebot<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kaeuferGebotFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KaeuferGebot {
  return kern.fuer(gameState, matchdayId);
}
