/**
 * REGEL KADER_AM_WECHSEL (22.12., Doku `docs/regeln/kader-am-wechsel.md`).
 *
 * Chris 22.12.: „Jedes Team, egal welche Liga und egal in welchem Land ... 16 Spieler plus 2 junge Nachwuchsspieler ... du kannst an Spieltag 3 schon mal einen
 * Spieler verkaufen, weil der wechselt ja eh erst nach dem 10. Spieltag. Kannst dann am 8. Spieltag einen kaufen ... hättest du auch wieder 12.“
 * "neu": Mindest- und Hoechstkader gelten fuer den Vollzugstag (`lib/market/erwarteter-kader.ts`), "alt": heutiger Kader bei der Zusage.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kaderAmWechsel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KADER_AM_WECHSEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaderAmWechsel = "alt" | "neu";

export type KaderAmWechselWechsel = RegelWechsel<KaderAmWechsel>;

export type KaderAmWechselStempel = RegelStempel<KaderAmWechsel>;

export const KADER_AM_WECHSEL_VORGABE: KaderAmWechsel = "neu";

const kern = definiereRegelStempel<KaderAmWechsel>({
  feld: "kaderAmWechsel",
  envName: "OLY_KADER_AM_WECHSEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KADER_AM_WECHSEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaderAmWechselSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kaderAmWechselStempelNachLaden(gameState: RegelStempelQuelle, schalter: KaderAmWechsel = kaderAmWechselSchalter()): KaderAmWechselStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kaderAmWechsel`. Rein und idempotent. */
export function stempleKaderAmWechsel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kaderAmWechselFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KaderAmWechsel {
  return kern.fuer(gameState, matchdayId);
}
