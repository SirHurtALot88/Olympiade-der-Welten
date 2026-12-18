/**
 * REGEL TRANSFER_MITTE (18.12.): zweites Transferfenster zur Saisonmitte und Verkauf vormerken.
 *
 * Chris 18.12.: „wollten wir verkaeufe und kaeufe nicht auch zur mitte der saison erlauben? UND ich faende es gut wenn man
 * spieler zu jeder zeit verkaufen kann -> dann muesste aber ne warnung kommen dass sie erst zum naechsten fenster in der mitte
 * der saison oder am ende gehen und zu dem wert den sie dann haben! [...] ich will aber so meta gaming verhindern dass 1 diszi
 * super laeuft und man den spieler den man loswerden will dann raus kickt.“ Daraus (Doku `docs/regeln/transfer-mitte.md`):
 *   - "neu": Kaufen UND Verkaufen sind auch nach der Haelfte der Spieltage offen (vor dem naechsten Spieltag).
 *   - Verkauf ausserhalb eines Fensters wird VORGEMERKT (zum Wert des Fensterzeitpunkts, zuruecknehmbar) oder geht SOFORT mit
 *     15 % Abschlag auf den Verkaufswert.
 *   - "alt": wie vorher (nur Saisonstart-Fenster, Verkauf nur im Fenster).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.transferMitte`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TRANSFER_MITTE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TransferMitte = "alt" | "neu";

export type TransferMitteWechsel = RegelWechsel<TransferMitte>;

export type TransferMitteStempel = RegelStempel<TransferMitte>;

export const TRANSFER_MITTE_VORGABE: TransferMitte = "neu";

const kern = definiereRegelStempel<TransferMitte>({
  feld: "transferMitte",
  envName: "OLY_TRANSFER_MITTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TRANSFER_MITTE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const transferMitteSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function transferMitteStempelNachLaden(gameState: RegelStempelQuelle, schalter: TransferMitte = transferMitteSchalter()): TransferMitteStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.transferMitte`. Rein und idempotent. */
export function stempleTransferMitte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function transferMitteFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TransferMitte {
  return kern.fuer(gameState, matchdayId);
}
