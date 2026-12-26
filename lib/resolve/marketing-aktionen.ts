/**
 * REGEL MARKETING_AKTIONEN (26.12., Doku `docs/regeln/marketing-aktionen.md`). Alle vier Spieltage waehlt jeder Klub eine Marketing-Aktion
 * mit Folgen; Geld wird ueber den Werbetopf je Liga nur umverteilt. Neue Spiele ab Spieltag 1, LAUFENDE Spielstaende ab dem naechsten
 * Spieltag (nicht erst zur naechsten Saison; der gerade offene Block ist dann waehlbar).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.marketingAktionen`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_MARKETING_AKTIONEN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "alt-sofort" | "aus-sofort"       Notbremse: ab sofort keine neue Wahl; schon Gewaehltes bleibt und wird im Werbetopf ausgeglichen
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MarketingAktionen = "alt" | "neu";

export type MarketingAktionenWechsel = RegelWechsel<MarketingAktionen>;

export type MarketingAktionenStempel = RegelStempel<MarketingAktionen>;

export const MARKETING_AKTIONEN_VORGABE: MarketingAktionen = "neu";

const kern = definiereRegelStempel<MarketingAktionen>({
  feld: "marketingAktionen",
  envName: "OLY_MARKETING_AKTIONEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MARKETING_AKTIONEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const marketingAktionenSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function marketingAktionenStempelNachLaden(gameState: RegelStempelQuelle, schalter: MarketingAktionen = marketingAktionenSchalter()): MarketingAktionenStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.marketingAktionen`. Rein und idempotent. */
export function stempleMarketingAktionen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** NOTBREMSE `OLY_MARKETING_AKTIONEN=alt-sofort`: wirkt sofort fuer jeden Spielstand. */
export function marketingAktionenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_MARKETING_AKTIONEN"] ?? process.env["OLY_MARKETING_AKTIONEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function marketingAktionenFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): MarketingAktionen {
  return kern.fuer(gameState, matchdayId);
}
