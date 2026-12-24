/**
 * REGEL ERLOES_NACH_FREIGABE (24.12.): vom Verkaufserlös wird so viel frei, wie der Vorstand gerade freigibt. Doku `docs/regeln/not-reserve.md`.
 *
 * Chris, 24.12.: „die quoten pasen nicht, bei 100% vom vorstand müssten auch 100% vom verkauf ins budget laufen nciht 90%“.
 * Ersetzt den festen Abschlag von 90 % aus der Regel `notReserve`. Der Anteil ist die Freigabe (100 / 90 / 80 / 70 %, nie über 100 %).
 * Gelesen nur von `verkaufserloeseFreiAnteil` (lib/market/transferfenster-gemeinsam.ts).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.erloesNachFreigabe`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_ERLOES_NACH_FREIGABE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ErloesNachFreigabe = "alt" | "neu";

export type ErloesNachFreigabeWechsel = RegelWechsel<ErloesNachFreigabe>;

export type ErloesNachFreigabeStempel = RegelStempel<ErloesNachFreigabe>;

export const ERLOES_NACH_FREIGABE_VORGABE: ErloesNachFreigabe = "neu";

const kern = definiereRegelStempel<ErloesNachFreigabe>({
  feld: "erloesNachFreigabe",
  envName: "OLY_ERLOES_NACH_FREIGABE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ERLOES_NACH_FREIGABE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const erloesNachFreigabeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function erloesNachFreigabeStempelNachLaden(gameState: RegelStempelQuelle, schalter: ErloesNachFreigabe = erloesNachFreigabeSchalter()): ErloesNachFreigabeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.erloesNachFreigabe`. Rein und idempotent. */
export function stempleErloesNachFreigabe<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function erloesNachFreigabeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ErloesNachFreigabe {
  return kern.fuer(gameState, matchdayId);
}
