/**
 * REGEL AUSLAND_SCHUTZ (01.01.; Doku `docs/regeln/schatten-welt.md`, Abschnitt „Schwache Länder“). Chris 01.01.: „ok das ist ein Problem auf dauer sterben die so“.
 * Mit `neu` zahlt ein Klub aus Brumeval/Vesperia einem Klub aus Aurelien/Solmara keine Ablöse für dessen Aussortierten (`vermittleErsetzten`).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandSchutz`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLAND_SCHUTZ` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandSchutz = "alt" | "neu";

export type AuslandSchutzWechsel = RegelWechsel<AuslandSchutz>;

export type AuslandSchutzStempel = RegelStempel<AuslandSchutz>;

export const AUSLAND_SCHUTZ_VORGABE: AuslandSchutz = "neu";

const kern = definiereRegelStempel<AuslandSchutz>({
  feld: "auslandSchutz",
  envName: "OLY_AUSLAND_SCHUTZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_SCHUTZ_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandSchutzSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandSchutzStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandSchutz = auslandSchutzSchalter()): AuslandSchutzStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandSchutz`. Rein und idempotent. */
export function stempleAuslandSchutz<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandSchutzFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandSchutz {
  return kern.fuer(gameState, matchdayId);
}
