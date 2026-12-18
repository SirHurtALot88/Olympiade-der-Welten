/**
 * PUNKTETABELLE JE POD-GROESSE (18.12., Anschluss A der Grossen Staffel, B12-Fundstellen 3 und 9, docs/design/staffel-gross-bau-18-12.md).
 *
 * EINE kleine, reine Quelle fuer die Liga-Punkte nach Platz in einer Gruppe (Pod), statt des festen Vierer-Tupels [2, 1, 0, 0] an jeder Stelle:
 * Buchung (`mini-dm-pod-resolve.ts`, `bahn-pod-resolve.ts`) und Prognose (`spielplan-prognose.ts`) lesen dieselbe Funktion (gezeigt = gebucht).
 *
 *  - Vierergruppe (und jede Groesse ausser 16): Chris' Sonderregel 2-1-0-0 (14.09.), Zeichen fuer Zeichen wie vorher; ein Platz jenseits der
 *    Tabelle zaehlt 0.
 *  - 16 Teams (Staffel im Format „gross“, `lib/resolve/staffel-format.ts`): Chris' Leiter 4,5 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 /
 *    0,5 / 0,5 (Summe 36,5, `leiterPunkte` in `punkte-format.ts`). Gleiche Punkte bei Paaren (3-4, 5-6 ...) sind gewollt: der Platz bleibt strikt,
 *    nur die Punkte teilen sich.
 */
import { leiterPunkte, STAFFEL_TEAMS } from "@/lib/standings/punkte-format";

/** Chris' Sonderregel fuer Mini-DM und jede Vierergruppe (14.09.): 2-1-0-0 nach Platzierung im Pod, Summe 3 je Pod. */
export const MINI_DM_POD_TEAM_PUNKTE: readonly [number, number, number, number] = [2, 1, 0, 0];

const LEITER_16: readonly number[] = Array.from({ length: STAFFEL_TEAMS }, (_, index) => leiterPunkte(index + 1, STAFFEL_TEAMS) ?? 0);

/** Die Punkte aller Plaetze (Index 0 = Platz 1) fuer einen Pod der Groesse `podGroesse`. */
export function podPunkteTabelle(podGroesse: number): readonly number[] {
  return podGroesse === STAFFEL_TEAMS ? LEITER_16 : MINI_DM_POD_TEAM_PUNKTE;
}

/** Liga-Punkte fuer den Platz `platzIndex` (0 = Platz 1) in einem Pod der Groesse `podGroesse`. */
export function podTeamPunkte(podGroesse: number, platzIndex: number): number {
  return podPunkteTabelle(podGroesse)[platzIndex] ?? 0;
}
