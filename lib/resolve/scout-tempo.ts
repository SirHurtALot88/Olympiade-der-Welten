/**
 * REGEL SCOUT_TEMPO (18.12.): so viele Spieler sichtet ein Scouting-Auftrag je Spieltag (Tabelle `SCOUT_TEMPO_NEU` in
 * lib/scouting/scout-auftrag-tabelle.ts, vorher 1/1/2/2/3/3, jetzt 2/3/4/5/6/8 je Office-Stufe 0 bis 5).
 * Chris, 18.12.: „vielleicht muss man das Scouting auch nochmal an sich verbessern, ne? Dass man mehr gescoutet bekommt oder so.“
 * Doku: docs/design/scouting-nutzbar-18-12.md. Ohne Stempel im Spielstand gilt das alte Tempo (roher Stand, Werkzeuge, alte Tests).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.scoutTempo`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCOUT_TEMPO` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ScoutTempo = "alt" | "neu";

export type ScoutTempoWechsel = RegelWechsel<ScoutTempo>;

export type ScoutTempoStempel = RegelStempel<ScoutTempo>;

export const SCOUT_TEMPO_VORGABE: ScoutTempo = "neu";

const kern = definiereRegelStempel<ScoutTempo>({
  feld: "scoutTempo",
  envName: "OLY_SCOUT_TEMPO",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCOUT_TEMPO_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const scoutTempoSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function scoutTempoStempelNachLaden(gameState: RegelStempelQuelle, schalter: ScoutTempo = scoutTempoSchalter()): ScoutTempoStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.scoutTempo`. Rein und idempotent. */
export function stempleScoutTempo<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function scoutTempoFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ScoutTempo {
  return kern.fuer(gameState, matchdayId);
}
