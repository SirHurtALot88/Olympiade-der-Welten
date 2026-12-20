/**
 * REGEL SCHATTEN_WERTUNG (20.12., Scheibe T4, Doku `docs/regeln/schatten-welt.md`, Abschnitt „Schnell-Wertung“).
 *
 * Chris 20.12.: „Die Auslandsligen spielen Saison 1 ganz normal mit: simuliert, nicht in der Arena. Schon an Spieltag 6 will ich ein anderes Team ansehen
 * und von einem externen Team ein Angebot bekommen.“ Jeder der 160 Auslandsklubs bestreitet an jedem gebuchten Spieltag seine zwei Duelle (wie unsere
 * Teams), mit Siegpunkten wie bei uns (3P/2P/U/N), Tabelle je Liga und PP je Spieler auf derselben Skala wie unsere Liga. Rechnung nur mit Zahlen,
 * Ergebnisse im Spielstand (`gameState.schattenWelt.wertung`, klein gehalten).
 * "alt" = keine Schnell-Wertung (Rueckweg); "neu" = Schnell-Wertung nach jedem gebuchten Spieltag. Wirkt nur im Battle-Modus und nur mit Welt.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.schattenWertung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCHATTEN_WERTUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SchattenWertung = "alt" | "neu";

export type SchattenWertungWechsel = RegelWechsel<SchattenWertung>;

export type SchattenWertungStempel = RegelStempel<SchattenWertung>;

export const SCHATTEN_WERTUNG_VORGABE: SchattenWertung = "neu";

const kern = definiereRegelStempel<SchattenWertung>({
  feld: "schattenWertung",
  envName: "OLY_SCHATTEN_WERTUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCHATTEN_WERTUNG_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const schattenWertungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function schattenWertungStempelNachLaden(gameState: RegelStempelQuelle, schalter: SchattenWertung = schattenWertungSchalter()): SchattenWertungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.schattenWertung`. Rein und idempotent. */
export function stempleSchattenWertung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function schattenWertungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SchattenWertung {
  return kern.fuer(gameState, matchdayId);
}
