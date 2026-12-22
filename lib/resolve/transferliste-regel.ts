/**
 * REGEL TRANSFERLISTE_REGEL (19.12., Scheibe TL1, Doku `docs/regeln/transferliste.md`, Konzept `gesamtkonzept.md` Abschnitt 8b).
 *
 * Chris 18.12.: Jedes Team kann jederzeit Spieler auf die Transferliste setzen (nur Signal, kein Sofortverkauf); Markt-Filter und Spalte „Schnäppchen“.
 * Seit 22.12. ohne Grenze; wie der Spieler es aufnimmt: Stempel `listenStimmung`.
 * Sichtbar und wirksam nur zusammen mit dem Oberschalter `verhandlungNeuFuer` (Unterstempel-Regel V0); Standard heute: nirgends sichtbar.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.transferlisteRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TRANSFERLISTE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TransferlisteRegel = "alt" | "neu";

export type TransferlisteRegelWechsel = RegelWechsel<TransferlisteRegel>;

export type TransferlisteRegelStempel = RegelStempel<TransferlisteRegel>;

export const TRANSFERLISTE_REGEL_VORGABE: TransferlisteRegel = "neu";

const kern = definiereRegelStempel<TransferlisteRegel>({
  feld: "transferlisteRegel",
  envName: "OLY_TRANSFERLISTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TRANSFERLISTE_REGEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const transferlisteRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function transferlisteRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: TransferlisteRegel = transferlisteRegelSchalter()): TransferlisteRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.transferlisteRegel`. Rein und idempotent. */
export function stempleTransferlisteRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function transferlisteRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TransferlisteRegel {
  return kern.fuer(gameState, matchdayId);
}
