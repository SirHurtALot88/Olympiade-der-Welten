/**
 * REGEL VERMITTLER_ANGEBOT (22.12., Doku `docs/regeln/spielervermittler.md`).
 *
 * Chris 22.12.: der Vermittler fragt sofort und danach bei jedem Spieltagsabschluss; findet er jemanden, kommt das Angebot ins Postfach zum
 * Annehmen oder Ablehnen. Ohne Zusage verkauft er nichts mehr von selbst.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.vermittlerAngebot`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_VERMITTLER_ANGEBOT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VermittlerAngebot = "alt" | "neu";

export type VermittlerAngebotWechsel = RegelWechsel<VermittlerAngebot>;

export type VermittlerAngebotStempel = RegelStempel<VermittlerAngebot>;

export const VERMITTLER_ANGEBOT_VORGABE: VermittlerAngebot = "neu";

const kern = definiereRegelStempel<VermittlerAngebot>({
  feld: "vermittlerAngebot",
  envName: "OLY_VERMITTLER_ANGEBOT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERMITTLER_ANGEBOT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vermittlerAngebotSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function vermittlerAngebotStempelNachLaden(gameState: RegelStempelQuelle, schalter: VermittlerAngebot = vermittlerAngebotSchalter()): VermittlerAngebotStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.vermittlerAngebot`. Rein und idempotent. */
export function stempleVermittlerAngebot<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function vermittlerAngebotRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VermittlerAngebot {
  return kern.fuer(gameState, matchdayId);
}
