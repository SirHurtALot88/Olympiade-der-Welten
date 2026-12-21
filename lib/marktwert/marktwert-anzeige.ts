/**
 * MARKTWERT-ANZEIGE (M3, Stempel `marktwertModell`, Doku `docs/regeln/marktwert.md`): was ein Betrachter vom Marktwert eines Spielers sieht.
 *
 * Chris 21.12.: EIGENE Spieler zeigen den Marktwert exakt, FREMDE eine Spanne (zum Beispiel „24 bis 31“). Je besser das Team den Spieler kennt (Wissensstufe aus Scouting-Buero,
 * Fund und frueherem Kader), desto enger: unbekannt etwa +-20 %, gesichtet +-10 %, voll gescoutet +-4 %. Der wahre Wert liegt irgendwo in der Spanne, NICHT in der Mitte
 * (die Lage ist je Spieler fest, `altersZufall(id, "mw", "spanne")`). Sortieren und Filtern rechnen mit dem unteren Rand (`von`), nie mit dem wahren Wert.
 * Ohne Nebel (`isScoutingNebelAus`) ist alles exakt. Die Zahl entsteht serverseitig fuer den Betrachter; der Browser bekommt weder Buch noch Staerke noch Alter fremder Spieler.
 *
 * Reine Funktionen ohne IO (das Scouting-Wissen liefert der Aufrufer als Stufe).
 */
import { altersZufall } from "@/lib/training/entwicklung-alter";

export type MwAnzeige = { von: number; bis: number; exakt: boolean };

/** Halbbreite der Spanne je Wissensstufe (0 bis 5): unbekannt 20 %, gesichtet 10 %, voll gescoutet 4 %. */
export function spannenHalbbreite(stufe: number): number {
  if (stufe >= 5) return 0.04;
  if (stufe >= 4) return 0.07;
  if (stufe >= 2) return 0.1;
  return 0.2;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

/** Die Anzeige eines Marktwerts: `exakt` ohne Spanne (zwei Stellen), sonst eine Spanne, in der der wahre Wert an fester, nicht mittiger Stelle liegt. */
export function marktwertAnzeigeVon(mw: number, playerId: string, input: { exakt: boolean; stufe: number }): MwAnzeige {
  const wert = Math.max(0, Number.isFinite(mw) ? mw : 0);
  if (input.exakt || wert <= 0) {
    const w = Math.round(wert * 100) / 100;
    return { von: w, bis: w, exakt: true };
  }
  const halb = spannenHalbbreite(input.stufe);
  // Lage 0,15 bis 0,85: der wahre Wert sitzt nie in der Mitte (0,5) und nie am Rand.
  const lage = 0.15 + 0.7 * altersZufall(playerId, "mw", "spanne");
  const von = Math.max(0, Math.floor((wert * (1 - 2 * halb * lage)) * 10) / 10);
  const bis = Math.max(von, Math.ceil((wert * (1 + 2 * halb * (1 - lage))) * 10) / 10);
  return { von: r1(von), bis: r1(bis), exakt: false };
}

/** Der Wert fuer Sortieren, Filtern und Summen: der untere Rand der Spanne (exakt: der Wert selbst). */
export const marktwertAnzeigeSortWert = (a: MwAnzeige): number => a.von;

/** Text fuer die Anzeige: „24,5“ oder „24 bis 31“. */
export function marktwertAnzeigeText(a: MwAnzeige, stellen = 1): string {
  const f = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: stellen });
  return a.exakt ? f(a.von) : `${f(a.von)} bis ${f(a.bis)}`;
}
