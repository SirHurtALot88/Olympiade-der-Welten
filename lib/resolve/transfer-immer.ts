/**
 * REGEL TRANSFER_IMMER (19.12.): Transfers gehen IMMER, ausgefuehrt wird erst im naechsten Fenster. Es gibt keine gesperrten Knoepfe mehr.
 *
 * Chris 19.12.: „und transfers muesste man nun IMMER taetigen koennen, sie werden dann halt erst zur pause oder zum saisonende durchgefuehrt
 * aber es gibt keine sperren mehr“. Die festen Regeln von 18.12. bleiben: kein Sofortkauf, kein Sofortverkauf, kein Abschlag (Meta-Gaming
 * mit Verletzten). Ausserhalb eines Fensters wird vorgemerkt, im naechsten Fenster ausgefuehrt (Saisonmitte, Saisonwechsel). Doku
 * `docs/regeln/transfer-immer.md`. Aufbauend auf den Stempeln `transferMitte` und `transferWechsel` (ohne sie gibt es kein Fenster zum Ausfuehren).
 *
 *   - "neu": Kauf, Verkauf UND Verlaengerung lassen sich jederzeit vormerken; eine Liste „Vorgemerkt“ zeigt alles je Team, jede Zeile ist
 *     stornierbar; das Geld fuer vorgemerkte Kaeufe ist im Budget reserviert (gebucht wird erst bei der Ausfuehrung); eine Vormerkung, die im
 *     Fenster nicht geht, faellt mit einer klaren Begruendung weg (nie liegen bleiben); Verlaengern ist auch in den Stationen nach den
 *     Vertraegen des Saisonwechsels erlaubt.
 *   - "alt": wie vor dem Stempel (Verkaufs-Vormerkungen, die nicht gehen, bleiben liegen; keine Reservierung; keine Verlaengerungs-Vormerkung).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.transferImmer`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TRANSFER_IMMER` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TransferImmer = "alt" | "neu";

export type TransferImmerWechsel = RegelWechsel<TransferImmer>;

export type TransferImmerStempel = RegelStempel<TransferImmer>;

export const TRANSFER_IMMER_VORGABE: TransferImmer = "neu";

const kern = definiereRegelStempel<TransferImmer>({
  feld: "transferImmer",
  envName: "OLY_TRANSFER_IMMER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TRANSFER_IMMER_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const transferImmerSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function transferImmerStempelNachLaden(gameState: RegelStempelQuelle, schalter: TransferImmer = transferImmerSchalter()): TransferImmerStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.transferImmer`. Rein und idempotent. */
export function stempleTransferImmer<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function transferImmerFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TransferImmer {
  return kern.fuer(gameState, matchdayId);
}
