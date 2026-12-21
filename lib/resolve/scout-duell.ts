/**
 * REGEL SCOUT_DUELL (21.12., Doku `docs/regeln/scouting-rest-duell.md`, Zahlen `SCOUT_DUELL_*` in `lib/scouting/scout-auftrag-tabelle.ts`).
 *
 * Chris, 21.12.: „man sollte immer automatisch ein bisschen die Teams scouten, gegen die man im Match aufläuft, also die aktiven Spieler lernt man automatisch etwas kennen“.
 * Wer an einem Spieltag gegen ein Team antritt, lernt dessen eingesetzte Spieler um eine Wissensstufe kennen (verblasst wie jede Sichtung); Menschen- und KI-Teams gleich.
 * Das Wissen steht in `seasonState.scoutDuellByTeamId` und fließt in die Wissensstufe ein, die Marktwert-Spanne, Potenzial-Spanne, Profil und KI-Sicht lesen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.scoutDuell`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_SCOUT_DUELL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ScoutDuell = "alt" | "neu";

export type ScoutDuellWechsel = RegelWechsel<ScoutDuell>;

export type ScoutDuellStempel = RegelStempel<ScoutDuell>;

export const SCOUT_DUELL_VORGABE: ScoutDuell = "neu";

const kern = definiereRegelStempel<ScoutDuell>({
  feld: "scoutDuell",
  envName: "OLY_SCOUT_DUELL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCOUT_DUELL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const scoutDuellSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function scoutDuellStempelNachLaden(gameState: RegelStempelQuelle, schalter: ScoutDuell = scoutDuellSchalter()): ScoutDuellStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.scoutDuell`. Rein und idempotent. */
export function stempleScoutDuell<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function scoutDuellFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ScoutDuell {
  return kern.fuer(gameState, matchdayId);
}
