/**
 * VERGLEICH-REITER im Spielerprofil (Chris, 20.12.): zwei Spieler nebeneinander, Unterschied je Zeile mit Pfeil in Grün oder Rot.
 * REINE ANZEIGE, React-frei (Test: `tests/spielerprofil-vergleich-modell.test.ts`).
 *
 * Vorzeichen und Farbe immer aus Sicht des Spielers, dessen Profil offen ist (A): Unterschied = A minus B. Grün heißt, A liegt in dieser
 * Zeile vorn. Bei „weniger ist besser“ (zum Beispiel Gehalt) dreht sich nur die Farbe, nicht das Vorzeichen; bei „neutral“ (zum
 * Beispiel Vertragslaufzeit) bleibt die Farbe aus, es gibt keine Wertung.
 */

export type DiffArt = "mehr" | "weniger" | "neutral";
export type DiffTon = "plus" | "minus" | "null" | "neutral";

export type Diff = {
  /** A minus B, jede Seite vorher auf die gezeigten Stellen gerundet (so geht die Rechnung im Bild auf). */
  wert: number;
  ton: DiffTon;
  pfeil: "▲" | "▼" | "=";
  /** „+7“, „−53“ oder „±0“ mit deutschem Komma. */
  text: string;
};

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function rundeAuf(wert: number, stellen: number): number {
  const faktor = 10 ** stellen;
  return Math.round(wert * faktor) / faktor;
}

/**
 * Unterschied zweier Werte. `null`, wenn eine Seite fehlt: im Scouting-Nebel (Bereich statt Zahl) gibt es keinen Unterschied,
 * ein Wert aus den Untergrenzen würde mehr verraten als die Bereiche selbst (Regel „Nebel“).
 */
export function vergleichDiff(a: number | null | undefined, b: number | null | undefined, opt: { art?: DiffArt; stellen?: number } = {}): Diff | null {
  if (!endlich(a) || !endlich(b)) return null;
  const stellen = opt.stellen ?? 0;
  const art = opt.art ?? "mehr";
  const wert = rundeAuf(rundeAuf(a, stellen) - rundeAuf(b, stellen), stellen);
  const betrag = Math.abs(wert).toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
  if (wert === 0) return { wert: 0, ton: "null", pfeil: "=", text: `±${betrag}` };
  const vorn = art === "weniger" ? wert < 0 : wert > 0;
  const ton: DiffTon = art === "neutral" ? "neutral" : vorn ? "plus" : "minus";
  return { wert, ton, pfeil: wert > 0 ? "▲" : "▼", text: `${wert > 0 ? "+" : "−"}${betrag}` };
}

export type DiffSortierung = "standard" | "vorsprung" | "rueckstand";

/** Reihenfolge der Zeilen nach dem Unterschied; Zeilen ohne Unterschied (Nebel) stehen am Ende, Gleichstand behält die Standardreihenfolge. */
export function sortiereNachDiff<T>(zeilen: readonly T[], diffVon: (zeile: T) => Diff | null, art: DiffSortierung): T[] {
  if (art === "standard") return [...zeilen];
  const vorzeichen = art === "vorsprung" ? -1 : 1;
  return zeilen
    .map((zeile, index) => ({ zeile, index, diff: diffVon(zeile) }))
    .sort((x, y) => {
      if (x.diff == null && y.diff == null) return x.index - y.index;
      if (x.diff == null) return 1;
      if (y.diff == null) return -1;
      return vorzeichen * (x.diff.wert - y.diff.wert) || x.index - y.index;
    })
    .map((eintrag) => eintrag.zeile);
}

export function naechsteSortierung(art: DiffSortierung): DiffSortierung {
  return art === "standard" ? "vorsprung" : art === "vorsprung" ? "rueckstand" : "standard";
}
