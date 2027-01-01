/**
 * REGEL KLUB_HALTUNG (Chris, 01.01.: Verkaufsgewinne sind gut, danach muss der Turnaround kommen). Wirkung `lib/market/klub-haltung.ts`, Doku `docs/regeln/klub-haltung.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.klubHaltung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_HALTUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubHaltung = "alt" | "neu";

export type KlubHaltungWechsel = RegelWechsel<KlubHaltung>;

export type KlubHaltungStempel = RegelStempel<KlubHaltung>;

export const KLUB_HALTUNG_VORGABE: KlubHaltung = "neu";

const kern = definiereRegelStempel<KlubHaltung>({
  feld: "klubHaltung",
  envName: "OLY_KI_HALTUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLUB_HALTUNG_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klubHaltungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function klubHaltungStempelNachLaden(gameState: RegelStempelQuelle, schalter: KlubHaltung = klubHaltungSchalter()): KlubHaltungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.klubHaltung`. Rein und idempotent. */
export function stempleKlubHaltung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Wirkt die Regel in diesem Spielstand? */
export function klubHaltungAktivFuer(gameState: RegelStempelQuelle): boolean {
  return kern.fuer(gameState) === "neu";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function klubHaltungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KlubHaltung {
  return kern.fuer(gameState, matchdayId);
}
