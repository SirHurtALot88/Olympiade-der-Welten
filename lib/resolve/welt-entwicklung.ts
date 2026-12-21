/**
 * REGEL WELT_ENTWICKLUNG (21.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt „Entwicklung der Auslandsspieler und des Pools“).
 *
 * Anlass: Der Messlauf ueber drei Saisons (PR #2836) fand, dass die Spieler OHNE Kader (Ausland ~1.800 und freier Pool) sich fast nicht entwickeln:
 * die alte Rechnung setzte den Schnitt auf 0 zurueck, ohne Alterskurve und Potenzial. "neu": dieselbe Entwicklung wie unsere Spieler
 * (Alterskurve mit Entfaltung und Altersabbau, Potenzial, weiche Bremse); fuers Ausland zaehlt die Einsatzquote der Auslandsliga
 * (Schnell-Wertung), der freie Pool wachst langsamer (2/3, Talente ohne Klub schliessen 3,6 statt 5,4 % ihrer Luecke).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.weltEntwicklung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_WELT_ENTWICKLUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WeltEntwicklung = "alt" | "neu";

export type WeltEntwicklungWechsel = RegelWechsel<WeltEntwicklung>;

export type WeltEntwicklungStempel = RegelStempel<WeltEntwicklung>;

export const WELT_ENTWICKLUNG_VORGABE: WeltEntwicklung = "neu";

const kern = definiereRegelStempel<WeltEntwicklung>({
  feld: "weltEntwicklung",
  envName: "OLY_WELT_ENTWICKLUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WELT_ENTWICKLUNG_VORGABE,
  // Laufender Spielstand erst ab dem naechsten Saisonwechsel (CLAUDE.md, Regel-Stempel-Muster); neues Spiel ab Saison 1.
  neuErstAbSaisonwechsel: true,
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const weltEntwicklungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function weltEntwicklungStempelNachLaden(gameState: RegelStempelQuelle, schalter: WeltEntwicklung = weltEntwicklungSchalter()): WeltEntwicklungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.weltEntwicklung`. Rein und idempotent. */
export function stempleWeltEntwicklung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function weltEntwicklungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): WeltEntwicklung {
  return kern.fuer(gameState, matchdayId);
}
