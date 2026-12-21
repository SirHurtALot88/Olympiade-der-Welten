/**
 * MARKTWERT-ANZEIGE (M3, Stempel `marktwertModell`, Doku `docs/regeln/marktwert.md`): was ein Betrachter vom Marktwert eines Spielers sieht.
 *
 * Chris 21.12. (Aenderung am selben Tag): **Der Marktwert ist fuer ALLE Spieler genau zu sehen, auch fuer fremde, ohne Spanne nach Scouting-Stufe.** Er ist ohnehin nur ein Anhaltspunkt;
 * die verdeckte Staerke, das Potenzial und das Buch bleiben verborgen (das Buch geht nie an den Browser, nur der fertige Wert). Sortieren, Filtern und Summen rechnen mit dem genauen Wert.
 * Das Feld `exakt` bleibt im Typ (immer `true`), damit Anzeige-Stellen, die eine Spanne kennen, unveraendert laufen.
 *
 * Reine Funktion ohne IO.
 */
export type MwAnzeige = { von: number; bis: number; exakt: boolean };

/** Die Anzeige eines Marktwerts: immer eine genaue Zahl (zwei Stellen), `von` = `bis`. */
export function marktwertAnzeigeVon(mw: number): MwAnzeige {
  const wert = Math.max(0, Number.isFinite(mw) ? mw : 0);
  const w = Math.round(wert * 100) / 100;
  return { von: w, bis: w, exakt: true };
}

/** Der Wert fuer Sortieren, Filtern und Summen: der genaue Wert. */
export const marktwertAnzeigeSortWert = (a: MwAnzeige): number => a.von;

/** Text fuer die Anzeige: „24,5“ (bei einer Spanne „24 bis 31“, falls ein Aufrufer sie noch baut). */
export function marktwertAnzeigeText(a: MwAnzeige, stellen = 1): string {
  const f = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: stellen });
  return a.exakt ? f(a.von) : `${f(a.von)} bis ${f(a.bis)}`;
}
