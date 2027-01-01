/**
 * REGEL MARKETING_WACHSTUM (01.01., Doku `docs/regeln/geld-rest.md`, Abschnitt "Marketing waechst mit"): das Marketing-Geld der Klubs waechst wie die Loehne und kommt OBENDRAUF.
 *
 * Chris 01.01. zum Gebaeude-Unterhalt: "das muesste eigentlich gut durch marketing aufgefangen werden koennen wenn sich das normal weiter entwickelt". Bis dahin
 * hatte das Marketing keinen Wachstumsweg (Teammarke und Werbe-Hoechstwert sind feste Betraege), waehrend neue Vertraege je Saison 1,5 % teurer werden.
 * Faktor = `lohnWachstumFaktorFuer` (ohne die Regeln `lohnWachstum` und `geldRest` 1). Angewandt in `fanEinnahmenFaktorFuer` (Buchung, Plan, Anzeige).
 *
 * Chris 01.01.: "ja es soll oben drauf kommen ... das sollte eigentlich entkoppelt sein, dafuer dann die tv gelder oder so etwas senken". Die Geldregel zaehlt beim
 * Marketing nur noch den Anker vom ersten Stichtag mit der Regel (mal `MARKETING_TV_ABZUG`); Wachstum, Wirtschaftslage und bessere Kader bleiben beim Klub.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.marketingWachstum`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_MARKETING_WACHSTUM` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder ohne Wachstum
 *   "alt-sofort"                       Notbremse, wirkt sofort
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

/** Das TV-Geld zaehlt das Anker-Marketing etwas hoeher: im Mittel vieler Saisons gleicht das Wachstum und die schiefe Boersen-Wirkung (runter doppelt) aus. */
export const MARKETING_TV_ABZUG = 1.04; // @stellschraube wirtschaft.marketingtvabzug

export type MarketingWachstum = "alt" | "neu";

export type MarketingWachstumWechsel = RegelWechsel<MarketingWachstum>;

export type MarketingWachstumStempel = RegelStempel<MarketingWachstum>;

export const MARKETING_WACHSTUM_VORGABE: MarketingWachstum = "neu";

const kern = definiereRegelStempel<MarketingWachstum>({
  feld: "marketingWachstum",
  envName: "OLY_MARKETING_WACHSTUM",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MARKETING_WACHSTUM_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const marketingWachstumSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function marketingWachstumStempelNachLaden(gameState: RegelStempelQuelle, schalter: MarketingWachstum = marketingWachstumSchalter()): MarketingWachstumStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.marketingWachstum`. Rein und idempotent. */
export function stempleMarketingWachstum<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function marketingWachstumFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): MarketingWachstum {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_MARKETING_WACHSTUM=alt-sofort` (kein Normalbetrieb). */
export function marketingWachstumNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_MARKETING_WACHSTUM"] ?? process.env["OLY_MARKETING_WACHSTUM"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel in diesem Spielstand? */
export function marketingWachstumAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  if (!gameState || marketingWachstumNotbremse()) return false;
  return marketingWachstumFuer(gameState, matchdayId) === "neu";
}
