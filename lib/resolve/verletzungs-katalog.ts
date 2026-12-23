/**
 * REGEL VERLETZUNGS_KATALOG (23.12., Regeldatei `docs/regeln/verletzung-folgen.md`, Abschnitt „Katalog je Disziplin“).
 *
 * Anlass, Chris 23.12.: Verletzungen sollen zur Disziplin passen („dass das angebunden ist an die Arten der Verletzungen“). Der Stempel schaltet, AUS WELCHER Liste Koerperteil und Name
 * einer Einsatzverletzung gezogen werden (`lib/verletzung/verletzungs-zuordnung.ts`). Haeufigkeit, Schwere und Dauer bleiben gleich. Wirkt nur zusammen mit `verletzungsFolgen` = „neu“.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.verletzungsKatalog`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_VERLETZUNG_KATALOG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerletzungsKatalog = "alt" | "neu";

export type VerletzungsKatalogWechsel = RegelWechsel<VerletzungsKatalog>;

export type VerletzungsKatalogStempel = RegelStempel<VerletzungsKatalog>;

export const VERLETZUNGS_KATALOG_VORGABE: VerletzungsKatalog = "neu";

const kern = definiereRegelStempel<VerletzungsKatalog>({
  feld: "verletzungsKatalog",
  envName: "OLY_VERLETZUNG_KATALOG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLETZUNGS_KATALOG_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verletzungsKatalogSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function verletzungsKatalogStempelNachLaden(gameState: RegelStempelQuelle, schalter: VerletzungsKatalog = verletzungsKatalogSchalter()): VerletzungsKatalogStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.verletzungsKatalog`. Rein und idempotent. */
export function stempleVerletzungsKatalog<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function verletzungsKatalogFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VerletzungsKatalog {
  return kern.fuer(gameState, matchdayId);
}
