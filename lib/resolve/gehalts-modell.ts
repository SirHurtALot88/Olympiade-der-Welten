/**
 * REGEL GEHALTS_MODELL (19.12., Konzept `transferwelt/gehalt-rework/gehalt-rework-19-12.md`, Doku `docs/regeln/gehalts-modell.md`).
 *
 * Anlass (Chris 19.12.): Gehaltskurve, Aufschlaege und Handgeld drehen nur am Marktwert-Gehalt. Neu entsteht die Forderung aus der LAGE des
 * Spielers: Marktgehalt (Gehaltsleiter x Leistung x Verlauf) und je Team eine eigene Forderung (alter Vertrag, Reiz des Teams, Nachfrage, Ego).
 * Diese Scheibe (G0/G1) legt NUR den Stempel und die reinen Rechenstellen an (`lib/contracts/gehalts-lage.ts`): kein Kauf, keine
 * Verlaengerung, keine Moral und keine Anzeige liest sie, das Spiel aendert sich nicht.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.gehaltsModell`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_GEHALTSMODELL` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   alt (Standard, heutiges Verhalten)
 *   "lage" | "neu" | "an"                           neues Modell ab dem naechsten gewerteten Spieltag (neues Spiel: ab Saison 1)
 *   "alt-sofort"                                    NOTBREMSE: sofort und fuer jeden Spielstand alt, ohne den Stempel zu fragen
 * Wirkt nur unter dem Oberschalter `OLY_VERHANDLUNG=neu` (`gehaltsModellAktivFuer`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";

export type GehaltsModell = "alt" | "lage";

export type GehaltsModellWechsel = RegelWechsel<GehaltsModell>;

export type GehaltsModellStempel = RegelStempel<GehaltsModell>;

export const GEHALTS_MODELL_VORGABE: GehaltsModell = "alt";

const kern = definiereRegelStempel<GehaltsModell>({
  feld: "gehaltsModell",
  envName: "OLY_GEHALTSMODELL",
  altWert: "alt",
  neuWert: "lage",
  vorgabe: GEHALTS_MODELL_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gehaltsModellSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function gehaltsModellStempelNachLaden(gameState: RegelStempelQuelle, schalter: GehaltsModell = gehaltsModellSchalter()): GehaltsModellStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.gehaltsModell`. Rein und idempotent. */
export function stempleGehaltsModell<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function gehaltsModellFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GehaltsModell {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_GEHALTSMODELL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function gehaltsModellNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GEHALTSMODELL"] ?? process.env["OLY_GEHALTSMODELL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort";
}

/** Gilt das Gehaltsmodell „Lage“? Oberschalter `verhandlungNeuFuer` UND eigener Stempel; ohne Spielstand (null) immer alt. */
export function gehaltsModellAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || gehaltsModellNotbremse()) return false;
  return verhandlungNeuFuer(gameState, matchdayId) && gehaltsModellFuer(gameState, matchdayId) === "lage";
}
