/**
 * REGEL SCHULDEN_VERKAUF (29.12.): Schuldendeckel, hoechstens zwei Kredite je Saison, verkaufen statt Kredit auf Kredit. Anlass, Chris-Wortlaut
 * und Zahlen: `docs/regeln/schulden-verkauf.md`. Nur gestempelte Battle-Spielstaende; ohne Stempel gilt "alt".
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.schuldenVerkauf`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCHULDEN_VERKAUF` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SchuldenVerkauf = "alt" | "neu";

export type SchuldenVerkaufWechsel = RegelWechsel<SchuldenVerkauf>;

export type SchuldenVerkaufStempel = RegelStempel<SchuldenVerkauf>;

export const SCHULDEN_VERKAUF_VORGABE: SchuldenVerkauf = "neu";

const kern = definiereRegelStempel<SchuldenVerkauf>({
  feld: "schuldenVerkauf",
  envName: "OLY_SCHULDEN_VERKAUF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCHULDEN_VERKAUF_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const schuldenVerkaufSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function schuldenVerkaufStempelNachLaden(gameState: RegelStempelQuelle, schalter: SchuldenVerkauf = schuldenVerkaufSchalter()): SchuldenVerkaufStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.schuldenVerkauf`. Rein und idempotent. */
export function stempleSchuldenVerkauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return gameState.scenarioMeta?.gameMode === "manager" ? gameState : kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function schuldenVerkaufFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SchuldenVerkauf {
  return (gameState as Partial<GameState> | null | undefined)?.seasonState?.schuldenVerkauf ? kern.fuer(gameState, matchdayId) : "alt";
}
