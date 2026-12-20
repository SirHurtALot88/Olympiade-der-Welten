/**
 * REGEL APRON_REGEL (20.12., Doku `docs/regeln/apron-regel.md`).
 *
 * Chris 20.12.: Ein paar Klubs horten, der Rest ist klamm; die Aprons sollen die Teams zusammenhalten, "dass die Teams sich nicht weit voneinander
 * wegentwickeln", und zwar "im Ausland natuerlich auch". Messung am Rechenmodell (Wirtschafts-Benchmark, `apron-wirkung.ts`): bei Median x 1,20/1,40
 * zahlt je Liga rund 1 Team, der Topf macht 0,2 % der Einnahmen. Neu: Linien Median x 1,05 / 1,20 (Saetze 0,8/1,6 und Deckel bleiben) UND Apron auch
 * in den 8 Auslandsligen (Jahresabschluss der Schatten-Welt, `lib/schatten/schatten-kern.ts`, je Liga eigener Median und Topf). "Sponsorquoten
 * nicht anfassen."
 *
 * `alt` = Linien 1,20/1,40, Apron nur in unseren zwei Ligen. `neu` = 1,05/1,20, Apron in allen zehn Ligen.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.apronRegel`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_APRON_REGEL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ApronRegel = "alt" | "neu";

export type ApronRegelWechsel = RegelWechsel<ApronRegel>;

export type ApronRegelStempel = RegelStempel<ApronRegel>;

export const APRON_REGEL_VORGABE: ApronRegel = "neu";

const kern = definiereRegelStempel<ApronRegel>({
  feld: "apronRegel",
  envName: "OLY_APRON_REGEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: APRON_REGEL_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const apronRegelSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function apronRegelStempelNachLaden(gameState: RegelStempelQuelle, schalter: ApronRegel = apronRegelSchalter()): ApronRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.apronRegel`. Rein und idempotent. */
export function stempleApronRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function apronRegelFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): ApronRegel {
  return kern.fuer(gameState, matchdayId);
}
