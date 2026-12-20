/**
 * REGEL TRANSFER_WECHSEL (19.12.): zweites gemeinsames Transferfenster zum Saisonwechsel, Kaufen UND Verkaufen.
 *
 * Chris 18.12./19.12. (Gesamtkonzept `transferwelt/gesamtkonzept.md`, Abschnitt 4a): Es gibt zwei Fenster, in denen alles sofort geht,
 * das zur Saisonmitte (Stempel `transferMitte`) und das zum Saisonwechsel zwischen Saisonende und naechstem Saisonstart. Heute ist
 * am Saisonende nur Verkaufen offen. Daraus (Doku `docs/regeln/transfer-wechsel.md`):
 *   - "neu": ab der Station nach den Vertraegen (`transfer_sell_phase`) darf auch gekauft werden; Kauf-Vormerkungen aus der zweiten
 *     Saisonhaelfte werden beim Oeffnen dieses Fensters ausgefuehrt. Kein Sofortverkauf und kein Sofortkauf ausserhalb der Fenster.
 *   - "alt": Saisonende nur Verkauf, Kaufen erst vor Spieltag 1 der neuen Saison, Vormerken nur in der ersten Saisonhaelfte.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.transferWechsel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TRANSFER_WECHSEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TransferWechsel = "alt" | "neu";

export type TransferWechselWechsel = RegelWechsel<TransferWechsel>;

export type TransferWechselStempel = RegelStempel<TransferWechsel>;

export const TRANSFER_WECHSEL_VORGABE: TransferWechsel = "neu";

const kern = definiereRegelStempel<TransferWechsel>({
  feld: "transferWechsel",
  envName: "OLY_TRANSFER_WECHSEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TRANSFER_WECHSEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const transferWechselSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function transferWechselStempelNachLaden(gameState: RegelStempelQuelle, schalter: TransferWechsel = transferWechselSchalter()): TransferWechselStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.transferWechsel`. Rein und idempotent. */
export function stempleTransferWechsel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function transferWechselFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TransferWechsel {
  return kern.fuer(gameState, matchdayId);
}
