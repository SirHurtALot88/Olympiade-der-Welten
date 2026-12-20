/**
 * REGEL GEHALTS_MARKT (20.12., Scheibe 1, Doku `docs/regeln/gehalts-markt.md`, Rechenkern `lib/contracts/gehalts-markt.ts`).
 *
 * Anlass (Chris 20.12.): Das Gehalt soll sich vom Marktwert lösen, ohne aus dem Ruder zu laufen, „möglichst wie im Football Manager“. Es gibt einen Markt:
 * Spieler fordern nach Leistung, Ruf, Wesen und Reiz des Klubs; jeder Klub hat eine eigene Zahlungsbereitschaft; wer niemanden findet, senkt seine Forderung
 * von Fenster zu Fenster weich, aber nie deutlich unter Wert; wer schnell besser wird, erwartet mehr.
 *
 * Diese Scheibe wirkt auf die KI-Käufe (`kaufForderungsFaktorFuer`) und das Lern-Buch der Vertragslosen (`seasonState.marktForderung`), nicht auf Käufe und
 * Verlängerungen der Menschen. Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.gehaltsMarkt`);
 * gebuchte Spieltage behalten ihren Wert. Kern: lib/resolve/regel-stempel-kern.ts.
 *
 * SCHALTER `OLY_GEHALTS_MARKT` (Server):
 *   nicht gesetzt | "alt" | "aus" | "0" | "false"   alt (heutiges Verhalten)
 *   "neu" | "an"                                    neue Regel ab dem naechsten gewerteten Spieltag (neues Spiel: ab Saison 1)
 *   "alt-sofort"                                    NOTBREMSE: sofort und fuer jeden Spielstand alt, ohne den Stempel zu fragen
 * Wirkt nur unter dem Oberschalter `OLY_VERHANDLUNG=neu` (`gehaltsMarktAktivFuer`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";

export type GehaltsMarkt = "alt" | "neu";

export type GehaltsMarktWechsel = RegelWechsel<GehaltsMarkt>;

export type GehaltsMarktStempel = RegelStempel<GehaltsMarkt>;

export const GEHALTS_MARKT_VORGABE: GehaltsMarkt = "alt";

const kern = definiereRegelStempel<GehaltsMarkt>({
  feld: "gehaltsMarkt",
  envName: "OLY_GEHALTS_MARKT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GEHALTS_MARKT_VORGABE,
  zusatzAltWoerter: ["alt-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const gehaltsMarktSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function gehaltsMarktStempelNachLaden(gameState: RegelStempelQuelle, schalter: GehaltsMarkt = gehaltsMarktSchalter()): GehaltsMarktStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.gehaltsMarkt`. Rein und idempotent. */
export function stempleGehaltsMarkt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function gehaltsMarktFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): GehaltsMarkt {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_GEHALTS_MARKT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function gehaltsMarktNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GEHALTS_MARKT"] ?? process.env["OLY_GEHALTS_MARKT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort";
}

/** Gilt der Gehaltsmarkt? Oberschalter `verhandlungNeuFuer` UND eigener Stempel; ohne Spielstand (null) immer alt. */
export function gehaltsMarktAktivFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || gehaltsMarktNotbremse()) return false;
  return verhandlungNeuFuer(gameState, matchdayId) && gehaltsMarktFuer(gameState, matchdayId) === "neu";
}
