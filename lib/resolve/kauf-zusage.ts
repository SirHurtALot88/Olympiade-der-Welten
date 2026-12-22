/**
 * REGEL KAUF_ZUSAGE (22.12.): ohne offenes Fenster wird ganz normal verhandelt, die Einigung ist verbindlich (ein Knopf statt „Vormerken“).
 * Chris-Wortlaut und Ablauf: `docs/regeln/kauf-zusage.md`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kaufZusage`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KAUF_ZUSAGE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaufZusage = "alt" | "neu";

export type KaufZusageWechsel = RegelWechsel<KaufZusage>;

export type KaufZusageStempel = RegelStempel<KaufZusage>;

export const KAUF_ZUSAGE_VORGABE: KaufZusage = "neu";

const kern = definiereRegelStempel<KaufZusage>({
  feld: "kaufZusage",
  envName: "OLY_KAUF_ZUSAGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAUF_ZUSAGE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaufZusageSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kaufZusageStempelNachLaden(gameState: RegelStempelQuelle, schalter: KaufZusage = kaufZusageSchalter()): KaufZusageStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kaufZusage`. Rein und idempotent. */
export function stempleKaufZusage<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kaufZusageFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KaufZusage {
  return kern.fuer(gameState, matchdayId);
}
