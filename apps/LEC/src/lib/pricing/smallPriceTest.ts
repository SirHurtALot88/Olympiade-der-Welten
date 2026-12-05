import { PRICE_FLOOR } from "./costEngine";

/**
 * Kleinpreis-Test (Plan P6, Chris 05.12.2026): Lohnt 5,99 € statt 4,99 €? Aktive Angebote zu 4,99 € mit Bestand und Verkäufen
 * in 365 Tagen werden per Los (fester Saatwert, reproduzierbar) geteilt: bis zu 40 Karten auf 5,99 €, dazu eine gleich große
 * Vergleichsgruppe, die bei 4,99 € bleibt. Nach etwa 6 Wochen wird der Deckungsbeitrag je Tag beider Gruppen verglichen.
 * Reine Funktion; der Test-Baustein (src/lib/experiments/) kann sie später als Gruppenauswahl einbinden.
 */
export const SMALL_PRICE_TEST = { groupSize: 40, testPrice: 5.99, seed: 20270105, weeks: 6 } as const;

export interface SmallPriceCandidate {
  articleId: string;
  active: boolean;
  hidden: boolean;
  stock: number;
  price: number;
  units365: number;
}

export interface SmallPriceGroups {
  /** Karten, die auf `testPrice` gehen. */
  test: string[];
  /** Vergleichsgruppe, bleibt bei 4,99 €. */
  control: string[];
  /** Wie viele Karten überhaupt infrage kamen. */
  eligible: number;
}

/** Kleiner, fester Zufallsgenerator (mulberry32): gleicher Saatwert = gleiche Folge. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isSmallPriceCandidate = (c: SmallPriceCandidate): boolean => c.active && !c.hidden && c.stock > 0 && c.units365 > 0 && Math.abs(c.price - PRICE_FLOOR) < 0.005;

/** Zieht die Gruppen. Gleiche Eingabe und gleicher Saatwert ergeben immer dieselben Gruppen (Reihenfolge der Eingabe egal). */
export function pickSmallPriceGroups(all: SmallPriceCandidate[], opts: { groupSize?: number; seed?: number } = {}): SmallPriceGroups {
  const size = opts.groupSize ?? SMALL_PRICE_TEST.groupSize;
  const rand = rng(opts.seed ?? SMALL_PRICE_TEST.seed);
  const pool = all.filter(isSmallPriceCandidate).map((c) => c.articleId).sort();
  // Fisher-Yates mit festem Zufall
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  // Gleich große Gruppen: höchstens die Hälfte des Pools je Gruppe
  const n = Math.min(size, Math.floor(pool.length / 2));
  return { test: pool.slice(0, n), control: pool.slice(n, 2 * n), eligible: pool.length };
}
