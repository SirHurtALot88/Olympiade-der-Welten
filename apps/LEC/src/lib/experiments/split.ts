/**
 * Los-Aufteilung für Tests (Chris, 05.12.2026): zwei Gruppen mit festem Saatwert, damit das Ergebnis reproduzierbar ist und nicht die ohnehin starken
 * Karten in einer Gruppe landen. Reine Funktion, ohne Datenbank.
 */

/** Kleiner, deterministischer Zufallsgenerator (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Saatwert aus einem Text (zum Beispiel dem Testnamen plus Datum). */
export function seedFromText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Teilt die Einträge per Los in zwei Gruppen (A bekommt bei ungerader Zahl den kleineren Teil). Gleiche Eingabe und gleicher Saatwert geben immer
 * dieselbe Aufteilung; die Reihenfolge der Eingabe spielt keine Rolle (vorher sortiert), die Gruppen sind überschneidungsfrei.
 */
export function splitByLot<T extends string>(ids: readonly T[], seed: number): { a: T[]; b: T[] } {
  const uniq = [...new Set(ids)].sort();
  const rnd = seededRandom(seed);
  // Fisher-Yates
  for (let i = uniq.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [uniq[i], uniq[j]] = [uniq[j], uniq[i]];
  }
  const half = Math.floor(uniq.length / 2);
  return { a: uniq.slice(0, half), b: uniq.slice(half) };
}
