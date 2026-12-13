/**
 * REGEL SCOUT_AUFTRAG_REGEL (13.12.). TODO: Anlass, Chris-Wortlaut und Doku-Verweis eintragen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.scoutAuftragRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCOUT_AUFTRAEGE` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ScoutAuftragRegel = "alt" | "neu";

export type ScoutAuftragRegelWechsel = RegelWechsel<ScoutAuftragRegel>;

export type ScoutAuftragRegelStempel = RegelStempel<ScoutAuftragRegel>;

export const SCOUT_AUFTRAG_REGEL_VORGABE: ScoutAuftragRegel = "neu";

const kern = definiereRegelStempel<ScoutAuftragRegel>({
  feld: "scoutAuftragRegel",
  envName: "OLY_SCOUT_AUFTRAEGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCOUT_AUFTRAG_REGEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const scoutAuftragRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function scoutAuftragRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: ScoutAuftragRegel = scoutAuftragRegelSchalter()): ScoutAuftragRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.scoutAuftragRegel`. Rein und idempotent. */
export function stempleScoutAuftragRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function scoutAuftragRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ScoutAuftragRegel {
  return kern.fuer(gameState, matchdayId);
}
