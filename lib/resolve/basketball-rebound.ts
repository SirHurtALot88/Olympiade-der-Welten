/**
 * REGEL BASKETBALL_REBOUND "KRAFT" (19.12., Fehlerklasse F16, docs/design/fehlerklassen-19-12.md Abschnitt 6 Punkt 4 und 8).
 *
 * Chris am 19.12.: Rebounds gehen an den Medic, unabhaengig von seiner Staerke; ein Spieler mit 18 Punkten bekommt nur Rating 1,4.
 * Entscheidung: die Zweitchance (Rebound-Gerangel) haengt kuenftig auch von Kraft (Power, Health) ab, und -- Chris 19.12. 17:03 --
 * mit kleinem Anteil von der Groesse (Skala 1-10, `attributeSheetStats.height`). Wertungswirksam, daher Stempel mit Rueckweg,
 * ohne Messlauf. Die Eignungsmatrix bleibt gesperrt: geaendert wird nur der Mischwert im Gerangel (arena-engine/31-05, `bbRebWert`),
 * `ZWEITCHANCE` selbst und jedes andere Rezept bleiben. Anteile: 70 % Zweitchance, 20 % Kraft (Power 70 / Health 30), 10 % Groesse, je Spiel auf gleiche Streuung angeglichen.
 * Umschlag `formatByDisciplineId.basketballRebound = "kraft"` (nur bei "neu"; "alt" laesst das Feld weg, der Motor rechnet dann die
 * reine Zweitchance). Nur Basketball.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.basketballRebound`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_BASKETBALL_REBOUND` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "aus-sofort" | "alt-sofort"       Notbremse: jeder Rechenweg sofort alt, auch fuer gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type BasketballRebound = "alt" | "neu";

export type BasketballReboundWechsel = RegelWechsel<BasketballRebound>;

export type BasketballReboundStempel = RegelStempel<BasketballRebound>;

export const BASKETBALL_REBOUND_VORGABE: BasketballRebound = "neu";

const kern = definiereRegelStempel<BasketballRebound>({
  feld: "basketballRebound",
  envName: "OLY_BASKETBALL_REBOUND",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: BASKETBALL_REBOUND_VORGABE,
  // Laufende Spielstaende wechseln erst am Saisonwechsel (Regel-Stempel-Muster): die Spielerwerte (PP/E1) aendern sich mit der Regel.
  neuErstAbSaisonwechsel: true,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  nurBattle: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const basketballReboundSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function basketballReboundStempelNachLaden(gameState: RegelStempelQuelle, schalter: BasketballRebound = basketballReboundSchalter()): BasketballReboundStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.basketballRebound`. Rein und idempotent. */
export function stempleBasketballRebound<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function basketballReboundFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): BasketballRebound {
  return kern.fuer(gameState, matchdayId);
}

/** NOTBREMSE: "aus-sofort" bzw. "alt-sofort" (Browser-Variable zuerst, dann Server) schaltet jeden Rechenweg sofort auf die reine Zweitchance. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_BASKETBALL_REBOUND ?? process.env.OLY_BASKETBALL_REBOUND ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Gilt die Kraft-Regel an diesem Spieltag? */
export function basketballReboundAktivFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): boolean {
  return !notbremse() && basketballReboundFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.basketballRebound = "kraft"`); ohne Feld rechnet der Motor die reine Zweitchance. */
export function basketballReboundUmschlag(gameState: RegelStempelQuelle, matchdayId?: string | null): { basketballRebound?: "kraft" } {
  return basketballReboundAktivFuer(gameState, matchdayId) ? { basketballRebound: "kraft" } : {};
}
