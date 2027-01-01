/**
 * REGEL KI_UEBERSCHUSS_KAUF (Chris, 01.01.: reiche KI-Klubs muessen bessere Spieler kaufen). Wirkung `lib/market/ueberschuss-kauf.ts`, Doku `docs/regeln/ki-ueberschuss-kauf.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiUeberschussKauf`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_UEBERSCHUSS` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiUeberschussKauf = "alt" | "neu";

export type KiUeberschussKaufWechsel = RegelWechsel<KiUeberschussKauf>;

export type KiUeberschussKaufStempel = RegelStempel<KiUeberschussKauf>;

export const KI_UEBERSCHUSS_KAUF_VORGABE: KiUeberschussKauf = "neu";

const kern = definiereRegelStempel<KiUeberschussKauf>({
  feld: "kiUeberschussKauf",
  envName: "OLY_KI_UEBERSCHUSS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_UEBERSCHUSS_KAUF_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiUeberschussKaufSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiUeberschussKaufStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiUeberschussKauf = kiUeberschussKaufSchalter()): KiUeberschussKaufStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiUeberschussKauf`. Rein und idempotent. */
export function stempleKiUeberschussKauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Wirkt die Regel in diesem Spielstand? */
export function kiUeberschussKaufAktivFuer(gameState: RegelStempelQuelle): boolean {
  return kern.fuer(gameState) === "neu";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiUeberschussKaufFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiUeberschussKauf {
  return kern.fuer(gameState, matchdayId);
}
