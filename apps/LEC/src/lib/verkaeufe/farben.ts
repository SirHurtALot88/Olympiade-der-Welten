/**
 * Farbstufen der Tabelle wie in der Olympiade (Chris 02.01.2027): Hellblau, Grün, Gelb, Orange, Rot.
 * Rang 1 ist immer der beste (bei Kosten und Quoten der niedrigste Wert). Gemessen an den letzten abgeschlossenen Monaten der Spalte (Rangplatz in Fünftel).
 */
export type Stufe = 0 | 1 | 2 | 3 | 4;
export const STUFEN_NAMEN = ["Bestes Fünftel", "Gut", "Mittel", "Schwach", "Schwächstes Fünftel"] as const;

/** 0 = hellblau (bestes Fünftel) … 4 = rot (schwächstes Fünftel); null ohne Vergleichswerte. */
export function stufeFuer(wert: number | null, referenz: number[], niedrigIstBesser: boolean): Stufe | null {
  if (wert === null || !Number.isFinite(wert) || referenz.length < 5) return null;
  // Anteil der Vergleichswerte, die besser sind als dieser (Gleichstand zählt halb)
  const besser = referenz.filter((r) => (niedrigIstBesser ? r < wert : r > wert)).length;
  const gleich = referenz.filter((r) => r === wert).length;
  const anteil = (besser + gleich / 2) / referenz.length;
  return Math.min(4, Math.floor(anteil * 5)) as Stufe;
}
