/**
 * REGEL SCOUT_TRUPP (19.12.): Scouts als Trupp, den man auf Aufträge verteilt (Scheibe 1 „Kern“ von „Scouts verteilen“).
 * Chris, 18.12.: Scouts als Größe, die man auf Aufträge verteilt; ohne Auftrag scouten sie zufällig; höchstens 5 Aufträge; Pflichtfilter gegen
 * „eine Milliarde Spieler“. Mit „neu": Trupp 5/7/9/11/13/15 Scouts (Office-Stufe 0 bis 5), je Scout 2 Sichtungen je Spieltag in seinem Auftrag, bis
 * 5 Aufträge, Gebühr nur für Scouts über 5. Zahlen NUR in lib/scouting/scout-auftrag-tabelle.ts, Kern in lib/scouting/scout-auftraege.ts.
 * Plan: /mnt/project-files/scouting-check/fix3/plan-scouts-verteilen.md (PM-Entscheide 19.12. im Abschnitt 5), docs/design/scouts-verteilen-19-12.md.
 * Die Regel wirkt nur zusammen mit `scoutAuftragRegel` „neu“ (Aufträge); ohne Stempel altes Tempo (roher Stand, Werkzeuge, alte Tests).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.scoutTrupp`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCOUT_TRUPP` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel (Plaetze und Tempo nach Office-Stufe, Gebuehr je Auftrag)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ScoutTrupp = "alt" | "neu";

export type ScoutTruppWechsel = RegelWechsel<ScoutTrupp>;

export type ScoutTruppStempel = RegelStempel<ScoutTrupp>;

export const SCOUT_TRUPP_VORGABE: ScoutTrupp = "neu";

const kern = definiereRegelStempel<ScoutTrupp>({
  feld: "scoutTrupp",
  envName: "OLY_SCOUT_TRUPP",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCOUT_TRUPP_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const scoutTruppSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function scoutTruppStempelNachLaden(gameState: RegelStempelQuelle, schalter: ScoutTrupp = scoutTruppSchalter()): ScoutTruppStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.scoutTrupp`. Rein und idempotent. */
export function stempleScoutTrupp<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function scoutTruppFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ScoutTrupp {
  return kern.fuer(gameState, matchdayId);
}
