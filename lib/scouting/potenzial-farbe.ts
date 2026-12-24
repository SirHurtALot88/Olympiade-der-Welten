/**
 * FARBE DES POTENZIALS (24.12.): EINE Rechenstelle für Mappe, Bericht, Draft-Brett, Steckbrief am Verhandlungstisch, Markt,
 * Vergleich und Aufträge. Reine Anzeige, keine Wertung.
 *
 * FESTE Grenzen (wie bei den Attributen), gefärbt wird die Mitte der gezeigten Spanne: ab 88 blau, ab 80 grün, ab 65 gelb,
 * ab 50 orange, darunter rot. Nicht aus den Mitten der gezeigten Spannen rechnen: ohne Wissen ist die Spanne 30 Punkte breit und
 * endet bei 100, ihre Mitten stauen sich bei 85, und Grün schrumpft auf 85 bis 85,5. Aus den wahren Werten (10 % blau ab 94)
 * gäbe es im Draft-Brett fast kein Blau.
 */
import { stufeFuer, stufenKlasse, type StufenSchwellenSpalte } from "@/lib/foundation/stufen-farbe";

/** Untergrenzen der Stufen 1 bis 6 (`stufeFuer({ grenzen })`): blau 88, grün 84 und 80, gelb 65, orange 57 und 50. */
export const POTENZIAL_GRENZEN_7: readonly number[] = [88, 84, 80, 65, 57, 50];

/** Dieselben Grenzen für die Fünf-Farben-Listen (Untergrenzen orange, gelb, grün, blau). */
export const POTENZIAL_SCHWELLEN: StufenSchwellenSpalte = [POTENZIAL_GRENZEN_7[5]!, POTENZIAL_GRENZEN_7[3]!, POTENZIAL_GRENZEN_7[2]!, POTENZIAL_GRENZEN_7[0]!];

/** Textfarbe (`sf-*`) zur Mitte einer gezeigten Potenzial-Spanne; leer ohne Wert. */
export function potenzialFarbKlasse(mitte: number | null | undefined): string {
  return stufenKlasse(stufeFuer({ wert: mitte, skala: "fest", grenzen: POTENZIAL_GRENZEN_7 })?.farbe ?? null);
}
