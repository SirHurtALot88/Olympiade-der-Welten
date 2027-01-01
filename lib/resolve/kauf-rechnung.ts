/**
 * REGEL KAUF_RECHNUNG (01.01.). Chris: Kauf fertiger Spieler muss sich gegen Entwickeln lohnen. Wirkung `lib/market/kauf-rechnung.ts`, Doku `docs/regeln/kauf-rechnung.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kaufRechnung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KAUF_RECHNUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaufRechnung = "alt" | "neu";

export type KaufRechnungWechsel = RegelWechsel<KaufRechnung>;

export type KaufRechnungStempel = RegelStempel<KaufRechnung>;

export const KAUF_RECHNUNG_VORGABE: KaufRechnung = "neu";

const kern = definiereRegelStempel<KaufRechnung>({
  feld: "kaufRechnung",
  envName: "OLY_KAUF_RECHNUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAUF_RECHNUNG_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaufRechnungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kaufRechnungStempelNachLaden(gameState: RegelStempelQuelle, schalter: KaufRechnung = kaufRechnungSchalter()): KaufRechnungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kaufRechnung`. Rein und idempotent. */
export function stempleKaufRechnung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kaufRechnungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KaufRechnung {
  return kern.fuer(gameState, matchdayId);
}
