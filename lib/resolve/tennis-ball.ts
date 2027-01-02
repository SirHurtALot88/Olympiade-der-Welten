/**
 * REGEL TENNIS_BALL (02.01., Chris' Ja zur Karte „Tennis so aendern, dass Schwaechere auch Baelle gewinnen?“).
 * Der Gewinner eines Ballwechsels wird nach dem Punktabstand ausgelost (p = 1/(1+exp(-Differenz/30))) statt fest verglichen.
 * Mechanik: arena-engine/40-14 (`tennisBallLos`) und 44-07 (`tennisPunkteVergleichen`). u.summe (rho, Pp) bleibt unveraendert.
 * Messung: 20 Begegnungen, 5:0 vorher 48 % (docs/regeln/abnahme-arena.md, „Tennis: Ballgewinner ausgelost“).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.tennisBall`);
 * gebuchte Spieltage behalten ihren Wert. NUR NEUE SPIELE: laufende Spiele bleiben unveraendert (`nur-neue-spiele.ts`).
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_TENNIS_BALL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istNeuesSpielMit, stempleNeuesSpielMarke, stempleNurNeueSpiele } from "@/lib/resolve/nur-neue-spiele";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TennisBall = "alt" | "neu";

export type TennisBallWechsel = RegelWechsel<TennisBall>;

export type TennisBallStempel = RegelStempel<TennisBall>;

export const TENNIS_BALL_VORGABE: TennisBall = "neu";

const kern = definiereRegelStempel<TennisBall>({
  feld: "tennisBall",
  envName: "OLY_TENNIS_BALL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TENNIS_BALL_VORGABE,
  nurBattle: true, // nur im Battle-Modus rechnet die Arena
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const tennisBallSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function tennisBallStempelNachLaden(gameState: RegelStempelQuelle, schalter: TennisBall = tennisBallSchalter()): TennisBallStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** SAISONWECHSEL, SPIELTAG und LADEN: nur ein als neu angelegtes Spiel wird fortgeschrieben, ein laufendes bleibt unveraendert. */
export function stempleTennisBall<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleNurNeueSpiele(gameState, "tennisBall", kern.stemple);
}

/** NEUES SPIEL (einziger Weg nach `neu`). Rein und idempotent. */
export function stempleTennisBallNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleNeuesSpielMarke(gameState, "tennisBall", kern.stemple, kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`. */
export function tennisBallFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): TennisBall {
  return istNeuesSpielMit(gameState, "tennisBall") ? kern.fuer(gameState, matchdayId) : "alt";
}

/** Umschlag-Teil `formatByDisciplineId.tennisBall`: nur fuer Tennis (und "alle") und nur unter der neuen Regel. */
export function tennisBallUmschlag(gameState: RegelStempelQuelle, disziplin: string | null | undefined, matchdayId?: string | null): { tennisBall?: "neu" } {
  return (disziplin === "tennis" || disziplin === "alle") && tennisBallFuer(gameState, matchdayId) === "neu" ? { tennisBall: "neu" } : {};
}
