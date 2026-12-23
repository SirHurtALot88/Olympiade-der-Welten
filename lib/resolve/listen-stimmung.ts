/**
 * REGEL LISTEN_STIMMUNG (22.12., Doku `docs/regeln/transferliste.md`).
 *
 * Chris 22.12.: „warum limit 3? man kann doch theoreitsch alle auf die liste setzen. Manche sind darüber sicher eher unglücklich als glücklich“.
 * Gelistete Spieler reagieren mit Stimmung (`lib/morale/listen-stimmung.ts`), viele Gelistete verunsichern die Kabine leicht.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.listenStimmung`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_LISTEN_STIMMUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ListenStimmung = "alt" | "neu";

export type ListenStimmungWechsel = RegelWechsel<ListenStimmung>;

export type ListenStimmungStempel = RegelStempel<ListenStimmung>;

export const LISTEN_STIMMUNG_VORGABE: ListenStimmung = "neu";

const kern = definiereRegelStempel<ListenStimmung>({
  feld: "listenStimmung",
  envName: "OLY_LISTEN_STIMMUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LISTEN_STIMMUNG_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const listenStimmungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function listenStimmungStempelNachLaden(gameState: RegelStempelQuelle, schalter: ListenStimmung = listenStimmungSchalter()): ListenStimmungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.listenStimmung`. Rein und idempotent. */
export function stempleListenStimmung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function listenStimmungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ListenStimmung {
  return kern.fuer(gameState, matchdayId);
}
