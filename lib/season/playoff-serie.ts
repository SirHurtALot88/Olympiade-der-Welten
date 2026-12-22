/**
 * DIE SERIE EINES PLAYOFF-DUELLS (Teil 2, 22.12.): was aus den einzeln gespielten Arena-Spielen wird. Rein, ohne Spielstand.
 *
 * Drei Disziplinen stehen mit der Paarung fest (ohne Wiederholung). Zwei Siege entscheiden. Ein Unentschieden zählt für keinen.
 * Steht es nach dem dritten Spiel gleich, gewinnt das Team aus der höheren Liga, also das aus Liga 1.
 */
import { PLAYOFF_SIEGE, PLAYOFF_SPIELE_MAX, losePlayoffDisziplinen } from "@/lib/season/aufstieg-playoff";

/** Ermüdung im Duell: je früherem Einsatz gehen Eignung und Attribute um diesen Anteil zurück. */
export const PLAYOFF_MUEDIGKEIT_JE_SPIEL = 0.05;
export const PLAYOFF_MUEDIGKEIT_REGEL = `Wer schon gespielt hat, geht müder ins nächste Spiel (−${PLAYOFF_MUEDIGKEIT_JE_SPIEL * 100} % je Einsatz).`;

export const PLAYOFF_GLEICHSTAND_REGEL = "Ein Unentschieden zählt für keinen. Bei Gleichstand nach drei Spielen gewinnt das Team aus Liga 1.";

/** Die drei Disziplinen des Duells (0 = erstes Duell), dieselbe Auslosung wie die Rechnung ohne Arena. */
export function playoffDisziplinenFuerDuell(seasonId: string, duellIndex: number): string[] {
  return losePlayoffDisziplinen(seasonId, (duellIndex + 1) * PLAYOFF_SPIELE_MAX).slice(duellIndex * PLAYOFF_SPIELE_MAX);
}

export type SerienStand = {
  siegeLiga1: number;
  siegeLiga2: number;
  unentschieden: number;
  /** `null`, solange noch gespielt wird. */
  siegerTeamId: string | null;
  /** Nummer (0-basiert) des nächsten Spiels; `null`, wenn entschieden. */
  naechstesSpiel: number | null;
};

/** `spiele` in Spielreihenfolge; `siegerTeamId: null` = Unentschieden. Spiele nach der Entscheidung zählen nicht. */
export function serienStand(liga1TeamId: string, liga2TeamId: string, spiele: ReadonlyArray<{ siegerTeamId: string | null }>): SerienStand {
  let siegeLiga1 = 0;
  let siegeLiga2 = 0;
  let unentschieden = 0;
  let gespielt = 0;
  for (const spiel of spiele.slice(0, PLAYOFF_SPIELE_MAX)) {
    if (siegeLiga1 >= PLAYOFF_SIEGE || siegeLiga2 >= PLAYOFF_SIEGE) break;
    gespielt++;
    if (spiel.siegerTeamId === liga1TeamId) siegeLiga1++;
    else if (spiel.siegerTeamId === liga2TeamId) siegeLiga2++;
    else unentschieden++;
  }
  const fertig = siegeLiga1 >= PLAYOFF_SIEGE || siegeLiga2 >= PLAYOFF_SIEGE || gespielt >= PLAYOFF_SPIELE_MAX;
  return {
    siegeLiga1,
    siegeLiga2,
    unentschieden,
    siegerTeamId: fertig ? (siegeLiga2 > siegeLiga1 ? liga2TeamId : liga1TeamId) : null,
    naechstesSpiel: fertig ? null : gespielt,
  };
}
