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
 * 19.12. (Chris: „kann nicht 7 Seasons dauern nen Auftrag fertig zu bekommen“): dritte Fassung „schnell“ (Tempo 4 bis 9, Sichtung gibt 40
 * Sicherheit, `SCOUT_TEMPO_SCHNELL`). „neu“ (Tempo 2 bis 8) bleibt als gültiger Wert in schon gestempelten Spielständen und im Test; ein
 * laufender Spielstand mit „neu“ wechselt ab dem naechsten gewerteten Spieltag auf „schnell“ (Lade-Migration des Kerns).
 *
 * SCHALTER `OLY_SCOUT_TEMPO` (Server):
 *   nicht gesetzt | "schnell" | "an"  neue Regel „schnell“ (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel (Tempo 1 bis 3, Sichtung 25)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ScoutTempo = "alt" | "neu" | "schnell";

export type ScoutTempoWechsel = RegelWechsel<ScoutTempo>;

export type ScoutTempoStempel = RegelStempel<ScoutTempo>;

export const SCOUT_TEMPO_VORGABE: ScoutTempo = "schnell";

const kern = definiereRegelStempel<ScoutTempo>({
  feld: "scoutTempo",
  envName: "OLY_SCOUT_TEMPO",
  altWert: "alt",
  neuWert: "schnell",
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
