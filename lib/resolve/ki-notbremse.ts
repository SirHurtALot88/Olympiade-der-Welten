/**
 * REGEL KI_NOTBREMSE (31.12.). Teure KI-Klubs ziehen die Notbremse; Anlass und Wortlaut in `docs/regeln/ki-notbremse.md`, Rechnung in `lib/market/ki-notbremse.ts`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiNotbremse`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_NOTBREMSE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiNotbremse = "alt" | "neu";

export type KiNotbremseWechsel = RegelWechsel<KiNotbremse>;

export type KiNotbremseStempel = RegelStempel<KiNotbremse>;

export const KI_NOTBREMSE_VORGABE: KiNotbremse = "neu";

const kern = definiereRegelStempel<KiNotbremse>({
  feld: "kiNotbremse",
  envName: "OLY_KI_NOTBREMSE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_NOTBREMSE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiNotbremseSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiNotbremseStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiNotbremse = kiNotbremseSchalter()): KiNotbremseStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiNotbremse`. Rein und idempotent. */
export function stempleKiNotbremse<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiNotbremseFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiNotbremse {
  return kern.fuer(gameState, matchdayId);
}
