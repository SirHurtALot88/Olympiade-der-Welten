import { cardmarketPfadFuerProdukt, cardValue, variantsOf, type CatalogIndex, type RarityMap } from "../market/catalog";
import { parseSetCode } from "../market/rarity";
import { toEnglishSetCode } from "../images/ygoprodeck";
import { buildCardmarketSearchUrl, buildCardmarketUrl } from "../pricing/marketPrice";

/**
 * Alle Cardmarket-Versionen derselben Karte im Set (Seltenheit, V.1/V.2) mit Werten und Link, damit Chris eine falsche Zuordnung sofort
 * sieht und auf der Prüfseite umstellen kann (Chris 27.12.2026). Die Seltenheit je Produkt kommt aus der Zuordnung `rarityMap.json`;
 * fehlt sie, bleibt sie leer und der Link führt in die Cardmarket-Suche.
 */
export interface Alternative {
  idProduct: number;
  /** Nummer der Version unter den gleichnamigen Produkten der Expansion (V.1, V.2 …); null bei nur einer. */
  version: number | null;
  seltenheit: string | null;
  trend: number | null;
  avg1: number | null;
  avg7: number | null;
  avg30: number | null;
  wert: number | null;
  link: string;
  direkt: boolean;
  gewaehlt: boolean;
}

// RA-Sets haben je Karte 7 Seltenheiten x 2 Versionen = 14 Produkte; bei 12 fielen die letzten (Ultimate Rare) weg (Chris 29.12.).
const MAX = 24;

/** Cardcluster/Cardmarket nennen sie „Prismatic Ultimate Rare", Chris und eBay-Titel „Ultimate Rare" (rarityCandidates). */
const ANZEIGE: Record<string, string> = { "Prismatic Ultimate Rare": "Ultimate Rare" };

export function alternativenFuer(index: CatalogIndex, rarityMap: RarityMap, code: string, gewaehlt: number | null, edition: "25th" | "original" | undefined, pack: number, englisch: boolean): Alternative[] {
  const parsed = parseSetCode(code);
  const name = index.nameByCode.get(toEnglishSetCode(code));
  if (!parsed || !name) return [];
  let cands = variantsOf(index, name, parsed.prefix, edition ?? "any");
  if (cands.length === 0) cands = variantsOf(index, name, parsed.prefix, "any");
  const karte = edition === "25th" ? undefined : rarityMap[parsed.prefix]?.[parsed.number];
  const nameVon = (id: number): string | null => {
    if (!karte) return null;
    const treffer = Object.entries(karte).filter(([, v]) => (Array.isArray(v) ? v.includes(id) : v === id)).map(([k]) => k);
    if (treffer.length === 0) return null;
    // Bei mehreren (Farbvarianten) die kürzeste, einfache Bezeichnung.
    return treffer.sort((a, b) => a.length - b.length)[0];
  };
  // Nur eine Expansion zeigen: Cardmarket führt manche Karten in zwei Expansionen (z. B. RA01: 5266 und 5404); die Liste mischte beide.
  // Maßgeblich ist die Expansion des gewählten Produkts, sonst die, in der die Zuordnung (rarityMap) ihre Produkte hat, sonst die mit den meisten.
  if (new Set(cands.map((c) => c.idExpansion)).size > 1) {
    const idsInMap = new Set(karte ? Object.values(karte).flat() : []);
    const zaehl = new Map<number, number>();
    for (const c of cands) zaehl.set(c.idExpansion, (zaehl.get(c.idExpansion) ?? 0) + (idsInMap.has(c.idProduct) ? 1000 : 1));
    const exp = cands.find((c) => c.idProduct === gewaehlt)?.idExpansion ?? [...zaehl.entries()].sort((a, b) => b[1] - a[1])[0][0];
    cands = cands.filter((c) => c.idExpansion === exp);
  }
  const proExpansion = new Map<number, number[]>();
  for (const c of cands) proExpansion.set(c.idExpansion, [...(proExpansion.get(c.idExpansion) ?? []), c.idProduct].sort((a, b) => a - b));
  return cands.slice(0, MAX).map((c) => {
    const p = index.prices.get(c.idProduct);
    const rKey = nameVon(c.idProduct);
    const gleiche = proExpansion.get(c.idExpansion) ?? [];
    const pfad = rKey ? cardmarketPfadFuerProdukt(index, c.idProduct, parsed.prefix, rKey) : null;
    const link = pfad
      ? buildCardmarketUrl(`https://www.cardmarket.com/de/YuGiOh/Products/Singles/${pfad}`, pack, englisch ? "EN" : "DE")
      : buildCardmarketSearchUrl(name, pack);
    return {
      idProduct: c.idProduct,
      version: gleiche.length > 1 ? gleiche.indexOf(c.idProduct) + 1 : null,
      seltenheit: rKey ? ((n) => ANZEIGE[n] ?? n)(rKey.replace(/(^|\s)(\S)/g, (_m, a: string, b: string) => a + b.toUpperCase())) : null,
      trend: p?.trend ?? null,
      avg1: p?.avg1 ?? null,
      avg7: p?.avg7 ?? null,
      avg30: p?.avg30 ?? null,
      wert: cardValue(p),
      link,
      direkt: !!pfad,
      gewaehlt: c.idProduct === gewaehlt,
    };
  });
}
