import { toEnglishSetCode } from "../images/ygoprodeck";
import { cardmarketExpansionSlug, cardmarketNameSlug, cardmarketRaritySlug } from "./cardmarketDirekt";
import { parseSetCode, rarityCandidates, rarityFromTitle, rarityKey } from "./rarity";

/**
 * Cardmarket-Marktwert je Artikel aus den oeffentlichen Katalogdateien
 * (kein Login, nicht hinter der Cloudflare-Sperre der Webseite):
 *
 *   Preisliste   priceGuide/price_guide_3.json        (3 = Yu-Gi-Oh!)
 *   Produkte     productList/products_singles_3.json
 *
 * Cardmarket-Produkte tragen weder Set-Code noch Seltenheit, nur Name + idExpansion.
 * Bruecken:
 *  - Set-Code (DE->EN) -> englischer Kartenname ueber YGOPRODeck.
 *  - Set-Praefix (RA02, CORI …) -> Cardmarket-Expansion(en) per Abstimmung: die Expansion,
 *    in der die meisten Karten dieses Sets vorkommen (plus Expansionen mit mindestens der
 *    Haelfte der Stimmen, fuer Sets mit Sonderdruck-Expansion).
 *  - Gibt es die Karte im Set in mehreren Seltenheiten, fuehrt Cardmarket gleichnamige
 *    Produkte OHNE Seltenheit. Die Zuordnung Seltenheit -> Produkt steht in rarityMap.json,
 *    gebaut aus Cardcluster (scripts/build-rarity-map.ts): Cardcluster zeigt je Seltenheit
 *    einen Preis, und der ist exakt der 7-Tage-Schnitt (avg7) des Cardmarket-Produkts —
 *    nachgemessen am 13.10. an 10.797 Varianten ohne eine Abweichung.
 *  - Fehlt Seltenheit oder Eintrag, steht ehrlich die Spanne statt eines geratenen Werts.
 */

export const CM_PRICE_GUIDE_URL = "https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_3.json";
export const CM_PRODUCTS_URL = "https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_3.json";

export interface CmProduct {
  idProduct: number;
  name: string;
  idExpansion: number;
  /** "2023-04-14 10:00:00"; Cardmarket fuehrt die 25th-Anniversary-Neuauflagen als Expansionen mit diesem Datum. */
  dateAdded?: string;
}

export interface CmPrice {
  idProduct: number;
  avg: number | null;
  low: number | null;
  trend: number | null;
  avg1: number | null;
  avg7: number | null;
  avg30: number | null;
}

interface YgoCard {
  name?: string;
  card_sets?: { set_code?: string; set_rarity?: string; set_name?: string }[];
}

/**
 * Seltenheits-Zuordnung: Set-Praefix -> Kartennummer -> Seltenheitsname (rarityKey) -> idProduct.
 * Ein Array statt einer Zahl heisst: mehrere Varianten hatten beim Bau denselben 7-Tage-Schnitt
 * (gleicher Preis, Zuordnung nicht beweisbar).
 */
export type RarityMap = Record<string, Record<string, Record<string, number | number[]>>>;

export interface CatalogIndex {
  /** Set-Code englisch -> englischer Kartenname */
  nameByCode: Map<string, string>;
  /** Set-Code englisch -> Seltenheiten des Drucks laut YGOPRODeck (Basis fuer den Rang-Rueckfall, wenn rarityMap.json das Set nicht kennt) */
  raritiesByCode: Map<string, string[]>;
  /** Set-Praefix -> Setname laut YGOPRODeck (Basis fuer den Cardmarket-Direktlink ausserhalb von RA01-RA05) */
  setNameByPrefix: Map<string, string>;
  /** Set-Praefix -> idExpansion(en) */
  expansionsByPrefix: Map<string, number[]>;
  /** Set-Praefix -> Expansionen der 25th-Anniversary-Neuauflage (LOB, MRD, SRL, PSV, DCR, IOC ...): deutsche Karten mit
   * Code -DE sind dort die Neuauflage, die Originale tragen den Sprachcode G (LOB-G108) bzw. E / keinen. */
  reprint25ByPrefix: Map<string, number[]>;
  /** kleingeschriebener Name -> Produkte */
  productsByName: Map<string, CmProduct[]>;
  prices: Map<number, CmPrice>;
}

const prefixOf = (code: string) => code.split("-")[0];

export function buildCatalogIndex(ygoCards: YgoCard[], cmProducts: CmProduct[], cmPrices: CmPrice[]): CatalogIndex {
  const productsByName = new Map<string, CmProduct[]>();
  for (const p of cmProducts) {
    const n = p.name.toLowerCase();
    (productsByName.get(n) ?? productsByName.set(n, []).get(n)!).push(p);
  }

  const nameByCode = new Map<string, string>();
  const raritiesByCode = new Map<string, string[]>();
  const setNameByPrefix = new Map<string, string>();
  const votes = new Map<string, Map<number, number>>();
  const uniq = new Map<string, Map<number, Set<string>>>();
  for (const card of ygoCards) {
    if (!card.name) continue;
    const exps = (productsByName.get(card.name.toLowerCase()) ?? []).map((p) => p.idExpansion);
    for (const set of card.card_sets ?? []) {
      const code = set.set_code?.toUpperCase();
      if (!code) continue;
      if (!nameByCode.has(code)) nameByCode.set(code, card.name);
      if (set.set_name && !setNameByPrefix.has(prefixOf(code))) setNameByPrefix.set(prefixOf(code), set.set_name);
      if (set.set_rarity) (raritiesByCode.get(code) ?? raritiesByCode.set(code, []).get(code)!).push(set.set_rarity);
      const v = votes.get(prefixOf(code)) ?? votes.set(prefixOf(code), new Map()).get(prefixOf(code))!;
      for (const e of exps) v.set(e, (v.get(e) ?? 0) + 1);
      // eindeutige Kartennamen je Praefix und Expansion (Basis der Jaccard-Wertung unten; mehrere Seltenheiten zaehlen nur einmal)
      const u = uniq.get(prefixOf(code)) ?? uniq.set(prefixOf(code), new Map()).get(prefixOf(code))!;
      for (const e of new Set(exps)) (u.get(e) ?? u.set(e, new Set()).get(e)!).add(card.name);
    }
  }
  // Zuordnung Set-Praefix -> Cardmarket-Expansionen ueber die Kartennamen des Sets (Chris, 13.11.): viele alte Karten stehen in
  // Dutzenden Expansionen (Strukturdecks, Neudrucke). Gewinnt die Expansion, deren Kartenliste dem Set am besten gleicht
  // (Jaccard: gemeinsame Namen / (Namen des Sets + Produkte der Expansion - gemeinsame)). Ein Set mit 45 Karten passt zu einer
  // Expansion mit 45 Produkten besser als zu einem Sammelset mit 300, das alle 45 nur enthaelt.
  const namesPerPrefixForScore = new Map<string, Set<string>>();
  for (const card of ygoCards) {
    for (const set of card.card_sets ?? []) {
      const code = set.set_code?.toUpperCase();
      if (!code || !card.name) continue;
      (namesPerPrefixForScore.get(prefixOf(code)) ?? namesPerPrefixForScore.set(prefixOf(code), new Set()).get(prefixOf(code))!).add(card.name);
    }
  }
  const namesPerExpansion = new Map<number, Set<string>>();
  for (const p of cmProducts) (namesPerExpansion.get(p.idExpansion) ?? namesPerExpansion.set(p.idExpansion, new Set()).get(p.idExpansion)!).add(p.name.toLowerCase());
  const expansionsByPrefix = new Map<string, number[]>();
  for (const [pre, byExp] of uniq) {
    const maxCommon = Math.max(0, ...[...byExp.values()].map((x) => x.size));
    if (maxCommon === 0) continue;
    const setSize = namesPerPrefixForScore.get(pre)?.size ?? 0;
    const scored = [...byExp]
      .filter(([, names]) => names.size >= maxCommon * 0.5)
      .map(([e, names]) => ({ e, j: names.size / Math.max(1, setSize + (namesPerExpansion.get(e)?.size ?? names.size) - names.size) }));
    const bestJ = Math.max(...scored.map((x) => x.j));
    // Nur die klar besten behalten; ein Neudruck mit gleicher Kartenliste (gleiches j) bleibt als zweite Expansion erhalten
    expansionsByPrefix.set(pre, scored.filter((x) => x.j >= bestJ * 0.8).map((x) => x.e));
  }

  // 25th-Anniversary-Neuauflagen: vollstaendige Sets, deren Produkte alle im Fenster 14.-16.04.2023 angelegt wurden
  // (nachgemessen am 11.11.: LOB 5339, MRD 5340, SRL/MRL 5341, PSV 5342, DCR 5343, IOC 5344).
  const dateByExpansion = new Map<number, { min: string; max: string }>();
  for (const p of cmProducts) {
    const d = (p.dateAdded ?? "").slice(0, 10);
    if (!d) continue;
    const cur = dateByExpansion.get(p.idExpansion);
    dateByExpansion.set(p.idExpansion, { min: cur && cur.min < d ? cur.min : d, max: cur && cur.max > d ? cur.max : d });
  }
  const namesPerPrefix = new Map<string, Set<string>>();
  for (const card of ygoCards) {
    for (const set of card.card_sets ?? []) {
      const code = set.set_code?.toUpperCase();
      if (!code || !card.name) continue;
      (namesPerPrefix.get(prefixOf(code)) ?? namesPerPrefix.set(prefixOf(code), new Set()).get(prefixOf(code))!).add(card.name);
    }
  }
  const reprint25ByPrefix = new Map<string, number[]>();
  for (const [pre, v] of votes) {
    const total = namesPerPrefix.get(pre)?.size ?? 0;
    const exps = [...v]
      .filter(([e, n]) => {
        const d = dateByExpansion.get(e);
        return total >= 40 && n >= total * 0.8 && !!d && d.min >= "2023-04-14" && d.max <= "2023-04-16";
      })
      .map(([e]) => e);
    if (exps.length > 0) reprint25ByPrefix.set(pre, exps);
  }

  return { nameByCode, raritiesByCode, setNameByPrefix, expansionsByPrefix, reprint25ByPrefix, productsByName, prices: new Map(cmPrices.map((p) => [p.idProduct, p])) };
}

/** Alle Cardmarket-Varianten einer Karte im Set, nach idProduct sortiert. `edition` waehlt Original oder 25th-Neuauflage. */
export function variantsOf(index: CatalogIndex, name: string, prefix: string, edition: "original" | "25th" | "any" = "any"): CmProduct[] {
  const reprints = index.reprint25ByPrefix.get(prefix) ?? [];
  const exps = edition === "25th" ? reprints : edition === "original" ? index.expansionsByPrefix.get(prefix)?.filter((e) => !reprints.includes(e)) : index.expansionsByPrefix.get(prefix);
  if (!exps) return [];
  return (index.productsByName.get(name.toLowerCase()) ?? [])
    .filter((p) => exps.includes(p.idExpansion))
    .sort((a, b) => a.idProduct - b.idProduct);
}

export type MarketResolution =
  | { quality: "eindeutig"; idProduct: number; price: CmPrice; how: "einzige_variante" | "seltenheit"; edition?: "25th" | "original"; rang?: true; mehrere?: "v-nummer" | "mittel" }
  | { quality: "mehrdeutig"; variants: number; trendMin: number | null; trendMax: number | null; why: "keine_seltenheit_im_titel" | "nicht_in_zuordnung" | "preise_weichen_ab" | "rang_mehrdeutig" }
  | { quality: "keiner"; reason: "kein_set_code" | "set_code_unbekannt" | "kein_produkt" };

/**
 * Marktwert je Karte: 7-Tage-Schnitt, sonst 30-Tage-Schnitt, sonst Trend, sonst Tiefstpreis.
 * Der 7-Tage-Schnitt ist exakt der Wert, den Cardcluster als Cardmarket-Preis zeigt;
 * der Trend ist bei wenig gehandelten Karten unbrauchbar (Beispiel: Trend 0,02 € bei Schnitt 12,85 €).
 */
export function cardValue(p: CmPrice | undefined): number | null {
  if (!p) return null;
  return p.avg7 ?? p.avg30 ?? p.trend ?? p.low ?? null;
}

/** Gleichpreisige Varianten (Array in der Zuordnung) gelten nur dann als eine, wenn ihre Preise heute noch beieinanderliegen. */
const TIE_TOLERANCE = 0.1;

/**
 * Seltenheitsstufen nach typischem Preis (aufsteigend); gemessen an rarityMap.json (13.10.2026). Innerhalb einer Stufe ist die Reihenfolge
 * nicht sicher (Starlight, Quarter Century, Grand Master ...), dort bleibt nur die Spanne der betroffenen Produkte.
 */
function rarityTier(name: string): number | null {
  const n = rarityKey(name);
  if (n === "new") return null;
  if (/(starlight|quarter century|grand master|ghost|10000|pharaohs rare \(secret)/.test(n)) return 5;
  if (/(ultimate|collectors|premium gold|gold rare|gold letter)/.test(n)) return 3;
  if (/secret/.test(n)) return 3;
  if (/ultra|pharaohs rare/.test(n)) return 2;
  if (/super/.test(n)) return 1;
  if (/(^|\s)(common|normal|rare)$/.test(n)) return 0;
  return null;
}

/**
 * Rang-Rueckfall (Set nicht in rarityMap.json): Hat YGOPRODeck genauso viele Seltenheiten fuer die Nummer wie Cardmarket Produkte,
 * ordnet der Preis die Stufen den Produkten zu (teurer = seltener). Liefert die in Frage kommenden Produkte (1 = sicher),
 * null wenn Anzahl oder Seltenheitsnamen nicht aufgehen.
 */
function resolveByRank(index: CatalogIndex, enCode: string, rarity: string, cands: CmProduct[]): CmProduct[] | null {
  const list = index.raritiesByCode.get(enCode);
  if (!list || list.length > cands.length || cands.length - list.length > 1 || new Set(list.map(rarityKey)).size !== list.length) return null;
  // Cardmarket fuehrt mehr Produkte als YGOPRODeck Seltenheiten kennt (neue Sets, Parallel-Druecke): dann gilt nur die niedrigste
  // gelistete Stufe als sicher (die zusaetzlichen Produkte sind in der Regel hoeherwertige Sonderdrucke), sie bekommt das billigste Produkt.
  const extra = cands.length - list.length;
  // ... aber nur bei neuen Expansionen (ab 2025); in alten Sets mit Neudrucken stimmte das nur in etwa drei von vier Faellen
  if (extra > 0 && !cands.every((c) => (c.dateAdded ?? "") >= "2025-01-01")) return null;
  // Foil-Sondersets (Starfoil, Shatterfoil, Mosaic: Battle Pack, Duelist Pack) preislich nicht einzuordnen
  if (list.some((r) => /starfoil|shatterfoil|mosaic/.test(rarityKey(r)))) return null;
  const tiers = list.map((r) => ({ r, t: rarityTier(r) }));
  const unknown = tiers.filter((x) => x.t === null).length;
  if (unknown > 1) return null;
  // Unbekannte Eintraege (YGOPRODeck: "New") zaehlen als oberste Stufe
  const sorted = tiers.map((x) => ({ r: x.r, t: x.t ?? 9 })).sort((a, b) => a.t - b.t);
  const wanted = rarityCandidates(rarity).map(rarityKey);
  const idx = sorted.findIndex((x) => wanted.includes(rarityKey(x.r)));
  if (idx < 0) return null;
  const tier = sorted[idx].t;
  if (extra > 0 && sorted.some((x) => x.t < tier)) return null;
  const byValue = [...cands].sort((a, b) => (cardValue(index.prices.get(a.idProduct)) ?? Infinity) - (cardValue(index.prices.get(b.idProduct)) ?? Infinity));
  // Produkte ohne Preis stehen hinten (oberste Stufe); mehrere ohne Preis lassen sich nicht ordnen
  const positions = sorted.map((x, i) => (x.t === tier ? i : -1)).filter((i) => i >= 0);
  if (extra > 0 && positions.length > 1) return null;
  return positions.map((i) => byValue[i]);
}

export function resolveMarket(
  index: CatalogIndex,
  setCodeIn: string | null,
  title: string | null,
  rarityMap: RarityMap
): MarketResolution {
  // Alte Codes (LOB-G108 deutsch, LOB-E108 / LOB-108 englisch) tragen kein -DE/-EN: das sind die ORIGINALE.
  // Mit -DE gelten in den Sets der 25th-Anniversary-Neuauflage (LOB, MRD, SRL, PSV, DCR, IOC) die Neuauflagen.
  let setCode = setCodeIn;
  let edition: "original" | "25th" | null = null;
  if (!setCode && title) {
    const legacy = title.toUpperCase().match(/\b([A-Z0-9]{2,5})-(?:[GE])?(\d{3})\b/);
    if (legacy && !/-(?:DE|EN)/.test(legacy[0])) {
      setCode = `${legacy[1]}-EN${legacy[2]}`;
      // Chris 16.12.2026: bei den Sets mit 25th-Neuauflage ist die 25th-Version der Benchmark, auch fuer alte Codes (LOB-G108)
      // Chris 16.12. gilt für echte 25th-Karten; trägt der Titel aber „1st“, „1. Auflage“ oder einen Gebrauchtzustand (GD/LP/MP/HP/PL), ist es die
      // Originalausgabe (29.12.2026: DCR-105 Secret Rare 1st und LOB-E041 GD standen mit dem Wert der Neuauflage da, 4,76 statt ca. 31 €).
      const originalHinweis = /(?<![A-Za-z0-9])(?:1st|1\.\s*Auflage|GD|LP|MP|HP|PL)(?![A-Za-z0-9])/i.test(title);
      edition = index.reprint25ByPrefix.has(legacy[1]) && !originalHinweis ? "25th" : "original";
    }
  }
  if (!setCode) return { quality: "keiner", reason: "kein_set_code" };
  const parsed = parseSetCode(setCode);
  const en = toEnglishSetCode(setCode);
  const name = index.nameByCode.get(en);
  if (!parsed || !name) return { quality: "keiner", reason: "set_code_unbekannt" };
  // Chris 16.12.2026: alte Karten aus LOB, MRD, SRL, MRL (und gleiche Neuauflagen): die 25th-Version von Cardmarket ist der Benchmark,
  // gleich welche Sprache der Code nennt. Fehlt dort ein Produkt, gilt das Original.
  if (edition === null && index.reprint25ByPrefix.has(parsed.prefix)) edition = "25th";

  let cands = edition === "25th" ? variantsOf(index, name, parsed.prefix, "25th") : [];
  if (cands.length === 0) {
    edition = edition === "25th" ? null : edition;
    cands = variantsOf(index, name, parsed.prefix, edition === "original" ? "original" : "any");
  }
  const editionTag = edition ?? undefined;
  if (edition === "25th" && cands.length === 1) {
    const price = index.prices.get(cands[0].idProduct);
    if (!price) return { quality: "keiner", reason: "kein_produkt" };
    return { quality: "eindeutig", idProduct: cands[0].idProduct, price, how: "einzige_variante", edition: "25th" };
  }
  if (cands.length === 0) return { quality: "keiner", reason: "kein_produkt" };
  if (cands.length === 1) {
    const price = index.prices.get(cands[0].idProduct);
    if (!price) return { quality: "keiner", reason: "kein_produkt" };
    return { quality: "eindeutig", idProduct: cands[0].idProduct, price, how: "einzige_variante", ...(editionTag ? { edition: editionTag } : {}) };
  }

  const spread = (why: "keine_seltenheit_im_titel" | "nicht_in_zuordnung" | "preise_weichen_ab" | "rang_mehrdeutig", products: CmProduct[]): MarketResolution => {
    const values = products.map((c) => cardValue(index.prices.get(c.idProduct))).filter((v): v is number => v !== null);
    // Liegen alle Kandidaten preislich praktisch beieinander (hoechstens 25 % plus 5 Cent), ist die Zuordnung egal: Mittelwert statt Spanne
    if (values.length === products.length && values.length > 1 && Math.max(...values) <= Math.min(...values) * 1.25 + 0.05) {
      const prs = products.map((c) => index.prices.get(c.idProduct)!);
      const avgOf = (f: (p: CmPrice) => number | null) => {
        const v = prs.map(f).filter((x): x is number => x !== null);
        return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
      };
      const id = [...products].sort((a, b) => a.idProduct - b.idProduct)[0].idProduct;
      const price: CmPrice = { ...prs[0], idProduct: id, avg: avgOf((p) => p.avg), low: avgOf((p) => p.low), trend: avgOf((p) => p.trend), avg1: avgOf((p) => p.avg1), avg7: avgOf((p) => p.avg7), avg30: avgOf((p) => p.avg30) };
      return { quality: "eindeutig", idProduct: id, price, how: "seltenheit", mehrere: "mittel" };
    }
    return {
      quality: "mehrdeutig",
      variants: products.length,
      trendMin: values.length ? Math.min(...values) : null,
      trendMax: values.length ? Math.max(...values) : null,
      why,
    };
  };

  const rarity = title ? rarityFromTitle(title) : null;
  if (!rarity) return spread("keine_seltenheit_im_titel", cands);
  // Die Seltenheits-Zuordnung (Cardcluster) gilt fuer die Originale; bei der Neuauflage bleibt nur die Spanne.
  const forCard = edition === "25th" ? undefined : rarityMap[parsed.prefix]?.[parsed.number];
  let entry = rarityCandidates(rarity)
    .map((r) => forCard?.[rarityKey(r)])
    .find((e) => e !== undefined);
  if (entry === undefined && forCard) {
    // Farbige Ausfuehrungen (Blue/Green/Purple Ultra Rare, Bronze/Green Rare ...) gelten als Gruppe der Seltenheit aus dem Titel
    const wanted = rarityCandidates(rarity).map(rarityKey);
    const group = Object.entries(forCard)
      .filter(([k]) => wanted.some((w) => new RegExp(`^(blue|green|purple|red|light blue|bronze|silver) ${w}$`).test(k)))
      .flatMap(([, v]) => (Array.isArray(v) ? v : [v]));
    if (group.length > 0) entry = [...new Set(group)];
  }
  if (entry === undefined) {
    // Set fehlt in rarityMap.json (z. B. ganz neues Set): Rang-Rueckfall statt der Spanne ueber alle Varianten.
    if (edition !== "25th" && !forCard) {
      // „v2“ und höher im Titel (Chris, z. B. Full Art bei MAMS): Hat Cardmarket mehr Produkte als die Kartendatenbank Seltenheiten kennt,
      // gibt der Rang-Rückfall der Stufe das billigste Produkt, das ist die v1. Eine v2 bekäme damit deren Preis; dann lieber keinen Wert (Spanne).
      const vTitel = title ? Number(title.toLowerCase().match(/(?<![a-z0-9])v(\d)(?![a-z0-9])/)?.[1]) : NaN;
      // v2 oder höher, „Full Art“ oder „FA“ im Titel: der Rang-Rückfall kennt nur eine Version je Seltenheit, also nie eindeutig (MAMS-DE002 UR v2 Full Art, 30.12.2026)
      const sonderDruck = vTitel >= 2 || /\b(?:full\s*art|FA)\b/i.test(title ?? "");
      if (sonderDruck && cands.length > 1) return spread("rang_mehrdeutig", cands);
      const ranked = resolveByRank(index, en, rarity, cands);
      if (ranked) {
        if (ranked.length === 1) {
          const price = index.prices.get(ranked[0].idProduct);
          if (!price) return { quality: "keiner", reason: "kein_produkt" };
          return { quality: "eindeutig", idProduct: ranked[0].idProduct, price, how: "seltenheit", rang: true, ...(editionTag ? { edition: editionTag } : {}) };
        }
        return spread("rang_mehrdeutig", ranked);
      }
    }
    return spread("nicht_in_zuordnung", cands);
  }

  const ids = (Array.isArray(entry) ? entry : [entry]).filter((id) => cands.some((c) => c.idProduct === id));
  if (ids.length === 0) return spread("nicht_in_zuordnung", cands);
  if (ids.length > 1) {
    const vals = ids.map((id) => cardValue(index.prices.get(id)));
    const known = vals.filter((v): v is number => v !== null);
    const lo = Math.min(...known);
    const hi = Math.max(...known);
    if (known.length !== vals.length || hi > lo * (1 + TIE_TOLERANCE) + 0.02) {
      // Mehrere Drucke derselben Seltenheit (Artwork-Paare, Farbvarianten): Chris' "v1", "v2" im Titel waehlt den n-ten Druck
      // (nach idProduct), sonst gilt der Mittelwert der Drucke. Beides ist am Marktwert als Naeherung gekennzeichnet.
      const sorted = [...ids].sort((a, b) => a - b);
      const vNr = title ? Number(title.toLowerCase().match(/(?<![a-z0-9])v(\d)(?![a-z0-9])/)?.[1]) : NaN;
      if (vNr >= 1 && vNr <= sorted.length) {
        const price = index.prices.get(sorted[vNr - 1]);
        if (price) return { quality: "eindeutig", idProduct: sorted[vNr - 1], price, how: "seltenheit", mehrere: "v-nummer", ...(editionTag ? { edition: editionTag } : {}) };
      }
      const prs = ids.map((id) => index.prices.get(id)).filter((p): p is CmPrice => !!p);
      // Mittelwert nur bei Drucken, die preislich zusammengehoeren (hoechstens Faktor 3); sonst bleibt die Spanne dieser Kandidaten
      if (prs.length === 0 || known.length !== vals.length || hi > lo * 3 + 0.1) return spread("preise_weichen_ab", cands.filter((c) => ids.includes(c.idProduct)));
      const avgOf = (f: (p: CmPrice) => number | null) => {
        const v = prs.map(f).filter((x): x is number => x !== null);
        return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
      };
      const price: CmPrice = { ...prs[0], idProduct: sorted[0], avg: avgOf((p) => p.avg), low: avgOf((p) => p.low), trend: avgOf((p) => p.trend), avg1: avgOf((p) => p.avg1), avg7: avgOf((p) => p.avg7), avg30: avgOf((p) => p.avg30) };
      return { quality: "eindeutig", idProduct: sorted[0], price, how: "seltenheit", mehrere: "mittel", ...(editionTag ? { edition: editionTag } : {}) };
    }
  }
  const price = index.prices.get(ids[0]);
  if (!price) return { quality: "keiner", reason: "kein_produkt" };
  return { quality: "eindeutig", idProduct: ids[0], price, how: "seltenheit", ...(editionTag ? { edition: editionTag } : {}) };
}

/**
 * Cardmarket-Direktpfad (hinter /de/YuGiOh/Products/Singles/) fuer ein eindeutig zugeordnetes Produkt:
 * <Expansion>/<Name>-V<n>-<Seltenheit>, n = Rang unter den gleichnamigen Produkten der Expansion nach idProduct
 * (wie in scripts/build-cardmarket-direktlinks.ts). Expansionsname = Setname laut YGOPRODeck. null, wenn etwas fehlt
 * oder die Karte nur eine Variante hat (dann reicht die Suche).
 */
const productIdCache = new WeakMap<CatalogIndex, Map<number, CmProduct>>();

export function cardmarketPfadFuerProdukt(index: CatalogIndex, idProduct: number, prefix: string, rarity: string): string | null {
  const expSlug = cardmarketExpansionSlug(prefix);
  if (!expSlug) return null;
  let byId = productIdCache.get(index);
  if (!byId) {
    byId = new Map();
    for (const list of index.productsByName.values()) for (const p of list) byId.set(p.idProduct, p);
    productIdCache.set(index, byId);
  }
  const product = byId.get(idProduct);
  if (!product) return null;
  const same = (index.productsByName.get(product.name.toLowerCase()) ?? []).filter((p) => p.idExpansion === product!.idExpansion).sort((a, b) => a.idProduct - b.idProduct);
  const nameSlug = cardmarketNameSlug(product.name);
  if (!nameSlug) return null;
  // Nur ein Produkt dieses Namens in der Expansion: die Seite heisst ohne Versionsnummer und Seltenheit
  if (same.length < 2) return `${expSlug}/${nameSlug}`;
  const n = same.findIndex((p) => p.idProduct === idProduct) + 1;
  return `${expSlug}/${nameSlug}-V${n}-${cardmarketRaritySlug(rarityKey(rarity))}`;
}
