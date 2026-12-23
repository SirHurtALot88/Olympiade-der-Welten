/**
 * REGEL VERLAENGERT_SPERRE (23.12.): wer gerade verlaengert hat, wechselt nicht im selben Transferfenster.
 * Chris-Wortlaut, Fenster und Ablauf: `docs/regeln/verlaengert-sperre.md`; die Rechnung steht in `lib/market/verlaengert-sperre.ts`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.verlaengertSperre`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_VERLAENGERT_SPERRE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort" | "alt-sofort"      Notbremse: sofort fuer jeden Spielstand
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerlaengertSperre = "alt" | "neu";

export type VerlaengertSperreWechsel = RegelWechsel<VerlaengertSperre>;

export type VerlaengertSperreStempel = RegelStempel<VerlaengertSperre>;

export const VERLAENGERT_SPERRE_VORGABE: VerlaengertSperre = "neu";

const kern = definiereRegelStempel<VerlaengertSperre>({
  feld: "verlaengertSperre",
  envName: "OLY_VERLAENGERT_SPERRE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLAENGERT_SPERRE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verlaengertSperreSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function verlaengertSperreStempelNachLaden(gameState: RegelStempelQuelle, schalter: VerlaengertSperre = verlaengertSperreSchalter()): VerlaengertSperreStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.verlaengertSperre`. Rein und idempotent. */
export function stempleVerlaengertSperre<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function verlaengertSperreFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): VerlaengertSperre {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE `OLY_VERLAENGERT_SPERRE=aus-sofort` (kein Normalbetrieb). */
export function verlaengertSperreNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERLAENGERT_SPERRE"] ?? process.env["OLY_VERLAENGERT_SPERRE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}
