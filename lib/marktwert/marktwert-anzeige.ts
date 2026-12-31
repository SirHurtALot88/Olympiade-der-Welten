/**
 * MARKTWERT-ANZEIGE (M3, Stempel `marktwertModell`, Doku `docs/regeln/marktwert.md`): was ein Betrachter vom Marktwert eines Spielers sieht.
 *
 * Mit Stempel `marktwertNebel` (Chris 21.12., „Wunderkinder verschleiern“): EIGENE Spieler zeigen den Marktwert exakt, FREMDE eine SPANNE (zum Beispiel „24 bis 31“). Ungescoutet ist sie sehr breit
 * (etwa ±45 %), mit jeder Wissensstufe (Scouting-Buero, Fund, frueherer Kader) wird sie enger (±30/18/11/7/4 %); erst in der Verhandlung nennt die Gegenseite ihre Forderung. Sehr junge
 * Ungescoutete bekommen eine noch breitere Spanne (bis x1,4 bei 18 Jahren). Der wahre Wert liegt irgendwo in der Spanne, NICHT in der Mitte (Lage je Spieler und Spiel fest, `altersZufall(id, "mw", "spanne")`; der Aufrufer mischt die Saat des Spiels in `playerId`, `mitSpannenSaat`).
 * Sortieren und Filtern rechnen mit dem unteren Rand (`von`), nie mit dem wahren Wert. Ohne den Stempel (alte Spiele, Rueckweg) sind alle genau, wie seit Chris 21.12. (#2822).
 * Das Buch (verdeckte Staerken) geht nie an den Browser, nur die fertige Anzeige. Der echte Marktwert (Abloese, Draft, Kaufpreise) bleibt serverseitig genau.
 *
 * Reine Funktionen ohne IO (das Scouting-Wissen liefert der Aufrufer als Stufe).
 */
import { altersZufall } from "@/lib/training/entwicklung-alter";

export type MwAnzeige = { von: number; bis: number; exakt: boolean };

/** Halbbreite der Spanne je Wissensstufe (0 bis 5): ungescoutet 45 %, dann 30, 18, 11, 7 und voll gescoutet 4 %. */
export function spannenHalbbreite(stufe: number): number {
  const s = Math.max(0, Math.min(5, Math.floor(Number.isFinite(stufe) ? stufe : 0)));
  return [0.45, 0.3, 0.18, 0.11, 0.07, 0.04][s]!;
}

/** Zuschlag auf die Breite fuer sehr junge, kaum gescoutete Spieler (Stufe 0 und 1, Alter unter 24): 18 Jahre x1,375 ... 23 Jahre x1,06, ab 24 x1. Das Alter selbst bleibt verdeckt, nur die Breite verraet „jung“. */
export function jugendBreite(stufe: number, alter: number | null | undefined): number {
  if (stufe >= 2 || alter == null || !Number.isFinite(alter) || alter >= 24) return 1;
  return 1 + (24 - Math.max(18, alter)) / 16;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Die Anzeige eines Marktwerts. `exakt` (oder ohne Eingabe) = eine genaue Zahl (zwei Stellen, `von` = `bis`); sonst eine Spanne, in der der wahre Wert an fester, nicht mittiger Stelle liegt.
 */
export function marktwertAnzeigeVon(mw: number, playerId?: string, input?: { exakt: boolean; stufe: number; alter?: number | null; anteil?: number }): MwAnzeige {
  const wert = Math.max(0, Number.isFinite(mw) ? mw : 0);
  if (!input || !playerId || input.exakt || wert <= 0) {
    const w = Math.round(wert * 100) / 100;
    return { von: w, bis: w, exakt: true };
  }
  // `anteil` = Stellschraube der Breite (1 = wie im laufenden Spiel; das Draft-Gehalt ist schmaler).
  const halb = spannenHalbbreite(input.stufe) * jugendBreite(input.stufe, input.alter) * (input.anteil ?? 1);
  // Lage 0,15 bis 0,40 oder 0,60 bis 0,85: der wahre Wert sitzt nie in der Mitte (0,5) und nie am Rand.
  const z = altersZufall(playerId, "mw", "spanne");
  const lage = z < 0.5 ? 0.15 + 0.25 * (z / 0.5) : 0.6 + 0.25 * ((z - 0.5) / 0.5);
  const von = Math.max(0, Math.floor(wert * (1 - 2 * halb * lage) * 10) / 10);
  const bis = Math.max(von, Math.ceil(wert * (1 + 2 * halb * (1 - lage)) * 10) / 10);
  return { von: r1(von), bis: r1(bis), exakt: false };
}

/** Der Wert fuer Sortieren, Filtern und Summen: der untere Rand der Spanne (exakt: der Wert selbst). */
export const marktwertAnzeigeSortWert = (a: MwAnzeige): number => a.von;

/** Ein Formatierer je Stellenzahl: `toLocaleString` baut ihn bei jedem Aufruf neu (Spielerliste: tausende Aufrufe). Gleicher Text. */
const FORMATE = new Map<number, Intl.NumberFormat>();
function format(stellen: number): Intl.NumberFormat {
  let f = FORMATE.get(stellen);
  if (!f) FORMATE.set(stellen, (f = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: stellen })));
  return f;
}

/** Text fuer die Anzeige: „24,5“ oder „24 bis 31“. */
export function marktwertAnzeigeText(a: MwAnzeige, stellen = 1): string {
  const f = (x: number) => format(stellen).format(x);
  return a.exakt ? f(a.von) : `${f(a.von)} bis ${f(a.bis)}`;
}

/** Mitte der sichtbaren Spanne (exakt: der Wert selbst). Nur für Schnitte und Ränge; verrät nichts, was die Spanne nicht zeigt. */
export const marktwertAnzeigeMitte = (a: MwAnzeige): number => (a.von + a.bis) / 2;

/** Sicherheitszuschlag auf die Breite der Summe: so liegt der wahre Kaderwert praktisch immer in der Spanne. */
const SUMMEN_ZUSCHLAG = 1.5;

/**
 * Summe mehrerer Anzeigen (Kaderwert eines fremden Teams). Die Ränder zu addieren wäre viel zu weit: die Fehler einzelner Spieler
 * gleichen sich aus. Darum Summe der Spannenmitten plus/minus die quadratisch addierten Halbbreiten. Alles aus Sichtbarem gerechnet,
 * verrät also nichts; der wahre Wert liegt darin, aber nicht in der Mitte (jeder Spieler sitzt außermittig in seiner Spanne).
 * `null`, wenn keine Anzeige verschleiert ist (dann gilt die genaue Zahl wie bisher).
 */
export function marktwertSummeVerdeckt(anzeigen: ReadonlyArray<MwAnzeige | null | undefined>): MwAnzeige | null {
  if (!anzeigen.some((a) => a && !a.exakt)) return null;
  let unten = 0;
  let oben = 0;
  let quadrate = 0;
  for (const a of anzeigen) {
    if (!a) continue;
    unten += a.von;
    oben += a.bis;
    quadrate += ((a.bis - a.von) / 2) ** 2;
  }
  const mitte = (unten + oben) / 2;
  const halb = SUMMEN_ZUSCHLAG * Math.sqrt(quadrate);
  // Nie weiter als die addierten Ränder (ein einzelner verdeckter Spieler behält seine Spanne).
  return { von: r1(Math.max(unten, mitte - halb)), bis: r1(Math.min(oben, mitte + halb)), exakt: false };
}
