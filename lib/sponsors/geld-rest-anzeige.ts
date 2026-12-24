/**
 * GELD_REST: NUR ANZEIGE VOR UND IM STARTDRAFT (24.12., Doku `docs/regeln/geld-rest.md`).
 *
 * Solange noch nicht gedraftet ist, rechnet das Spiel TV-Geld, Gehaltsrahmen, Startkasse und KI-Budget wie bisher (ein neuer Wert dort duennte die Kader aus). Gezeigt wird aber, was nach
 * dem Draft kommt: „Geld in der Liga“, die TV-Seite, die Sponsorseite und „Gehalt, das sich trägt“ lesen die Vorab-Schaetzung. Kein Aufrufer in Regel, Buchung oder KI.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { geldRestSchaetzungVorDraft } from "@/lib/sponsors/geld-rest-spielstand";
import type { GeldRestStand } from "@/lib/sponsors/geld-rest-stand";

// Eine Seite fragt je Klub und Spielerkarte: die Schaetzung wird je Spielstand-Objekt nur einmal gerechnet (nur fuer die Anzeige, die Regel rechnet immer frisch).
const merker = new WeakMap<GameState, GeldRestStand | null>();

/** Die Vorab-Schaetzung fuer die Anzeige; `null` ausserhalb der Draft-Zeit. */
export function geldRestAnzeigeSchaetzung(gameState: GameState): GeldRestStand | null {
  let stand = merker.get(gameState);
  if (stand === undefined) {
    stand = geldRestSchaetzungVorDraft(gameState);
    merker.set(gameState, stand);
  }
  return stand;
}

/** Derselbe Spielstand mit der Vorab-Schaetzung als Stand (nichts wird gespeichert); ausserhalb der Draft-Zeit unveraendert dieselbe Referenz. */
export function geldRestAnzeigeSicht(gameState: GameState): GameState {
  const stand = geldRestAnzeigeSchaetzung(gameState);
  return stand ? { ...gameState, seasonState: { ...gameState.seasonState, geldRestStand: stand } } : gameState;
}
