/**
 * REGEL DUELL_PAARUNG (29.12., Chris: „nicht die Besten gegeneinander antreten, sondern die Slots“; docs/regeln/abnahme-arena.md, „Bester gegen Besten“).
 * Die Paarung selbst: lib/lineups/duell-paarung.ts.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.duellPaarung`);
 * gebuchte Spieltage behalten ihren Wert. NUR NEUE SPIELE: laufende Spiele bleiben unveraendert (`nur-neue-spiele.ts`).
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_DUELL_PAARUNG` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istNeuesSpielMit, stempleNeuesSpielMarke, stempleNurNeueSpiele } from "@/lib/resolve/nur-neue-spiele";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DuellPaarung = "alt" | "neu";

export type DuellPaarungWechsel = RegelWechsel<DuellPaarung>;

export type DuellPaarungStempel = RegelStempel<DuellPaarung>;

export const DUELL_PAARUNG_VORGABE: DuellPaarung = "neu";

const kern = definiereRegelStempel<DuellPaarung>({
  feld: "duellPaarung",
  envName: "OLY_DUELL_PAARUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DUELL_PAARUNG_VORGABE,
  nurBattle: true, // nur im Battle-Modus rechnet die Arena
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const duellPaarungSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function duellPaarungStempelNachLaden(gameState: RegelStempelQuelle, schalter: DuellPaarung = duellPaarungSchalter()): DuellPaarungStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** SAISONWECHSEL, SPIELTAG und LADEN: nur ein als neu angelegtes Spiel wird fortgeschrieben, ein laufendes bleibt unveraendert. */
export function stempleDuellPaarung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleNurNeueSpiele(gameState, "duellPaarung", kern.stemple);
}

/** NEUES SPIEL (einziger Weg nach `neu`). Rein und idempotent. */
export function stempleDuellPaarungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return stempleNeuesSpielMarke(gameState, "duellPaarung", kern.stemple, kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`. */
export function duellPaarungFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): DuellPaarung {
  return istNeuesSpielMit(gameState, "duellPaarung") ? kern.fuer(gameState, matchdayId) : "alt";
}
