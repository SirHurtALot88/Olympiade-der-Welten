import type { SortimentRow } from "./viewModel";
import { RARITY_NAMES, rarityKey, rarityFromTitle } from "../market/rarity";
import { buildCardmarketSearchUrl, buildCardmarketUrl } from "../pricing/marketPrice";
import { roundToStep99 } from "../pricing/dynamicVk";

/**
 * Preis-Board (Sortiment, Ansicht "Kompakt"): was ist zu tun, und wie gross ist der Hebel?
 * Reine Funktionen, damit Sortierung und Anzeige-Werte testbar bleiben.
 */

/** VK, gegen den die Zielspanne bewertet wird: Listen-VK (eBay live), sonst realisierter Ø-VK. */
export function boardVk(row: SortimentRow): number {
  return row.listingVk ?? row.avgVkRealized;
}

export interface BoardGap {
  /** Abstand zur naechsten Spannengrenze in €: unter Minimum negativ, ueber Optimum positiv, in der Spanne 0. */
  euro: number;
  /** Dasselbe relativ zur Grenze (−0,32 = 32 % unter dem Minimum). */
  percent: number;
  /** Grenze, auf die der VK zu bewegen waere (Minimum bei zu guenstig, Optimum bei zu teuer), sonst null. */
  target: number | null;
}

/** Null ohne Zielspanne oder ohne VK. */
export function boardGap(row: SortimentRow): BoardGap | null {
  const m = row.market;
  const vk = boardVk(row);
  if (!m || m.targetMin === null || m.targetOpt === null || !(vk > 0)) return null;
  // Der Markt nimmt den Preis (frischer Verkauf zum heutigen VK): keine Abweichung, kein "auf X"-Vorschlag.
  if (m.provenByDemand) return { euro: 0, percent: 0, target: null };
  if (vk < m.targetMin) return { euro: vk - m.targetMin, percent: (vk - m.targetMin) / m.targetMin, target: m.targetMin };
  if (vk > m.targetOpt) return { euro: vk - m.targetOpt, percent: (vk - m.targetOpt) / m.targetOpt, target: m.targetOpt };
  return { euro: 0, percent: 0, target: null };
}

export type BoardSortKey = "abweichung" | "marktwert" | "vk" | "marge" | "verkaeufe" | "bestand" | "gewinnMonat" | "kapital" | "reichweite" | "letzterVerkauf" | "ek" | "avgvk" | "traffic" | "sterne" | "name";

/** Standardsortierung des Sortiments (Chris, 02.12.2026): der zuletzt verkaufte Artikel steht oben. */
export const DEFAULT_BOARD_SORT: BoardSortKey = "letzterVerkauf";

export const BOARD_SORT_LABEL: Record<BoardSortKey, string> = {
  abweichung: "Größte Abweichung",
  marktwert: "Marktwert",
  vk: "Dein VK",
  marge: "Marge bei Nachkauf",
  verkaeufe: "Verkäufe (365 T)",
  bestand: "Bestand",
  gewinnMonat: "Gewinn je Monat",
  kapital: "Gebundenes Kapital",
  reichweite: "Reichweite (längste zuerst)",
  letzterVerkauf: "Letzter Verkauf (jüngster zuerst)",
  ek: "Ø EK",
  avgvk: "Ø VK",
  traffic: "eBay-Traffic (Aufrufe)",
  sterne: "Traffic-Sterne (beste zuerst)",
  name: "Name",
};

/**
 * "Groesste Abweichung": Artikel mit belastbarem Urteil und Abweichung zuerst, nach |€| absteigend;
 * dann die im Rahmen, zuletzt die ohne Urteil. Bei Gleichstand nach Name — die Reihenfolge ist stabil.
 */
/** Durchschnittlicher VK je Stueck ueber die ganze Verkaufszeit (Lebenszeit-Fenster), Rueckfall auf den Referenz-Ø; 0 = unbekannt. */
export function lifetimeAvgVk(row: Pick<SortimentRow, "windows" | "avgVkRealized">): number {
  const all = row.windows.all;
  if (all && all.qty > 0 && all.avgPrice > 0) return all.avgPrice;
  return row.avgVkRealized > 0 ? row.avgVkRealized : 0;
}

export type VkTrend = "hoch" | "hoch_leicht" | "gleich" | "runter_leicht" | "runter";

/** Abweichung des heutigen VK vom Lebenszeit-Ø in Prozent und als Stufe: ab 15 % deutlich, ab 3 % leicht, darunter gleich. */
export function vkAbweichung(vk: number, avg: number): { pct: number; trend: VkTrend } | null {
  if (!(vk > 0) || !(avg > 0)) return null;
  const pct = ((vk - avg) / avg) * 100;
  const a = Math.abs(pct);
  const trend: VkTrend = a < 3 ? "gleich" : pct > 0 ? (a >= 15 ? "hoch" : "hoch_leicht") : a >= 15 ? "runter" : "runter_leicht";
  return { pct, trend };
}

export function sortBoard(rows: readonly SortimentRow[], key: BoardSortKey, reverse = false): SortimentRow[] {
  const byName = (a: SortimentRow, b: SortimentRow) => a.nameRaw.localeCompare(b.nameRaw, "de");
  const marketValue = (r: SortimentRow) => r.market?.value ?? r.market?.range?.max ?? -1;
  const rank = (r: SortimentRow): number => {
    if (!r.market?.rated) return 0;
    return boardGap(r)?.euro === 0 ? 1 : 2;
  };
  const copy = [...rows];
  copy.sort((a, b) => {
    switch (key) {
      case "abweichung": {
        const ra = rank(a);
        const rb = rank(b);
        if (ra !== rb) return rb - ra;
        // Ohne belastbares Urteil keine Abweichungs-Reihenfolge (die Spanne ist dort nur grob).
        if (ra === 0) return byName(a, b);
        return Math.abs(boardGap(b)?.euro ?? 0) - Math.abs(boardGap(a)?.euro ?? 0) || byName(a, b);
      }
      case "marktwert":
        return marketValue(b) - marketValue(a) || byName(a, b);
      case "vk":
        return boardVk(b) - boardVk(a) || byName(a, b);
      case "marge":
        return (a.market?.margin ?? 9) - (b.market?.margin ?? 9) || byName(a, b);
      case "verkaeufe":
        return (b.windows["365"]?.qty ?? 0) - (a.windows["365"]?.qty ?? 0) || byName(a, b);
      case "bestand":
        return b.stock - a.stock || byName(a, b);
      case "gewinnMonat":
        return (b.today?.perMonth ?? -1e9) - (a.today?.perMonth ?? -1e9) || byName(a, b);
      case "kapital":
        return (b.today?.capitalBound ?? -1) - (a.today?.capitalBound ?? -1) || byName(a, b);
      case "reichweite":
        return (b.stockMonthsCover ?? -1) - (a.stockMonthsCover ?? -1) || byName(a, b);
      case "letzterVerkauf": {
        // jüngster zuerst; ohne Verkauf ganz hinten
        const ta = a.lastSoldAt ? Date.parse(a.lastSoldAt) : -Infinity;
        const tb = b.lastSoldAt ? Date.parse(b.lastSoldAt) : -Infinity;
        return tb === ta ? byName(a, b) : tb > ta ? 1 : -1;
      }
      case "ek":
        return b.ek - a.ek || byName(a, b);
      case "avgvk":
        return lifetimeAvgVk(b) - lifetimeAvgVk(a) || byName(a, b);
      case "traffic":
        // meiste Aufrufe zuerst, dann Impressions; ohne Traffic-Bericht ganz hinten
        return (b.traffic?.views ?? -1) - (a.traffic?.views ?? -1) || (b.traffic?.impressions ?? -1) - (a.traffic?.impressions ?? -1) || byName(a, b);
      case "sterne":
        // beste zuerst, ohne Sterne ganz hinten
        return (b.traffic?.stars?.score ?? -1) - (a.traffic?.stars?.score ?? -1) || byName(a, b);
      case "name":
        return byName(a, b);
    }
  });
  if (reverse) copy.reverse();
  return copy;
}

export interface CleanTitle {
  /** Kartenname ohne Set-Code, Seltenheit, Zustand und Edition. */
  name: string;
  /** "3x" aus dem Titel, sonst 1. */
  pack: number;
  /** "1st" / "Unlimited" / "Limited", wenn im Titel. */
  edition: string | null;
}

/**
 * Anzeige-Name fuer das Board: der Titel traegt Set-Code, Seltenheit, Zustand und Edition schon
 * in eigenen Spalten bzw. Badges, doppelt gelesen ist nur Laerm. Rein kosmetisch — die Zuordnung
 * (Marktwert, Seltenheit) rechnet weiter mit dem vollen Titel.
 */
export function cleanTitle(nameRaw: string): CleanTitle {
  const gemerkt = CLEAN_CACHE.get(nameRaw);
  if (gemerkt) return { ...gemerkt };
  const r = cleanTitleRechne(nameRaw);
  // Reine Funktion, je Titel mehrfach gebraucht (Sortiment, Heute, Bestellungen): merken statt je Aufruf ~80 Regex neu zu bauen (29.12.2026).
  if (CLEAN_CACHE.size > 20000) CLEAN_CACHE.clear();
  CLEAN_CACHE.set(nameRaw, r);
  return { ...r };
}
const CLEAN_CACHE = new Map<string, CleanTitle>();

function cleanTitleRechne(nameRaw: string): CleanTitle {
  let t = nameRaw.replace(/^\s*(\d+)\s*x\s+/i, "$1x ");
  const packMatch = t.match(/^(\d+)x\s+/i);
  const pack = packMatch ? parseInt(packMatch[1], 10) : 1;
  if (packMatch) t = t.slice(packMatch[0].length);
  t = t.replace(/^Yu-Gi-Oh!?\s*/i, "");
  t = t.replace(/\b[A-Z0-9]{2,5}-(?:DE|EN)[A-Z]?\d{2,3}\b\s*/i, "");

  let edition: string | null = null;
  const ed = t.match(/\b(1st(?:\s*Ed(?:ition)?)?|Unlimited|Limited)\b/i);
  if (ed) edition = /^1st/i.test(ed[1]) ? "1st" : ed[1][0].toUpperCase() + ed[1].slice(1).toLowerCase();
  // Zustand, Edition und Seltenheit (ausgeschrieben, laengste Namen zuerst) am Ende abschneiden
  t = t.replace(/\b(NM|LP|MP|HP|EX|GD|PL)\b/g, " ").replace(/\b(1st(?:\s*Ed(?:ition)?)?|Unlimited|Limited)\b/gi, " ");
  for (const r of RARITY_NAMES) {
    const re = new RegExp(`\\s*${rarityKey(r).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\s*$`, "i");
    if (re.test(rarityKey(t))) {
      t = t.slice(0, t.length - (rarityKey(t).length - rarityKey(t).replace(re, "").length));
      break;
    }
  }
  // Kuerzel am Ende (SR, UR, ScR, QCSR, PlatSecR ...): nur entfernen, wenn sie als eigenes Wort am Ende stehen
  t = t.replace(/\s+(?:25th\s+|25\s+)?(?:QCSR|QCSCR|PSR|CR|SR|UR|SecR|ScR|UtR|UltiR|PlatSecR|PlatSR|Plat SecR|Platinum SecR|Platinum SR|QCentury)\s*$/i, "");
  return { name: t.replace(/\s+/g, " ").trim(), pack, edition };
}

/**
 * Suchcode fuer Cardmarket: ohne Sprachkuerzel. Cardmarket findet "MAMA-DE047" nicht,
 * "MAMA-047" sofort. Nicht erkennbare Codes bleiben unveraendert.
 */
export function cardmarketCode(setCode: string): string {
  const m = setCode.trim().toUpperCase().match(/^([A-Z0-9]+)-(?:DE|EN|FR|IT|PT|ES|SP|JP|KR)([A-Z]?\d+)$/);
  return m ? `${m[1]}-${m[2]}` : setCode.trim();
}

export interface EbayLinks {
  /** Das Angebot ansehen. */
  view: string | null;
  /** Das Angebot im Verkaeufer-Formular bearbeiten (Preis aendern). */
  revise: string | null;
  /** Suche im eigenen Shop, wenn die Artikelnummer unbekannt ist. */
  search: string;
  /** Verkaeufer-Cockpit (Seller Hub), aktive Angebote gefiltert auf die Karte: von dort aus beendet man das Angebot. */
  manage: string;
}

const SHOP = "https://www.ebay.de/str/lordenterichcards";

export const isPokemonTitle = (nameRaw: string): boolean => /^\s*(?:\d+\s*x\s+)?pok[eé]mon\b/i.test(nameRaw);

/** Englische Karte: Set-Code mit -EN oder "EN" als eigenes Wort im Titel (ohne DE). */
function isEnglishCard(row: Pick<SortimentRow, "setCode" | "nameRaw">): boolean {
  if (row.setCode && /-EN[A-Z]?\d/i.test(row.setCode)) return true;
  if (/\bDE\b/.test(row.nameRaw) || (row.setCode && /-DE/i.test(row.setCode))) return false;
  return /\bEN\b/.test(row.nameRaw);
}

/** Pokemon-Titel: "Pokemon 078/162 Flutter Mane Holo Promo ... NM EN" -> Nummer und Kartenname. */
export function pokemonParts(nameRaw: string): { number: string | null; name: string } {
  let t = nameRaw.replace(/^\s*\d+\s*x\s+/i, "").replace(/^\s*pok[eé]mon\s*/i, "");
  const num = t.match(/\b(\d{1,3}\/\d{1,3})\b/);
  const rest = t.replace(/\b\d{1,3}(?:\/\d{1,3})?\b/g, " ");
  const stop = rest.search(/\b(Holo|Reverse|Promo|Rare|NM|LP|MP|HP|EN|DE)\b/i);
  const name = (stop > 0 ? rest.slice(0, stop) : rest).replace(/\s+/g, " ").trim();
  return { number: num ? num[1] : null, name };
}

/** Kartencode aus dem Titel, auch wenn er kein normaler Set-Code ist (SHVI-DESE3, MRD-G090, IOC-SE1). */
export function titleCode(nameRaw: string): string | null {
  const m = nameRaw.match(/\b([A-Z0-9]{2,6}-(?:25TH-)?[A-Z]{0,4}[A-Z0-9]?\d{1,3}[A-Z]?)\b/);
  return m ? m[1] : null;
}

/**
 * Links zu eBay: direkt zum Angebot, sonst Suche im eigenen Shop. Gesucht wird so, wie der Code im
 * eBay-TITEL steht (also MIT DE: "RA03-DE169"); "RA03-169" findet dort nichts.
 */
export function ebayLinks(row: Pick<SortimentRow, "ebayItemId" | "setCode" | "nameRaw">): EbayLinks {
  const id = row.ebayItemId && /^\d{9,14}$/.test(row.ebayItemId) ? row.ebayItemId : null;
  let term: string;
  if (isPokemonTitle(row.nameRaw)) {
    const p = pokemonParts(row.nameRaw);
    term = [p.number, p.name].filter(Boolean).join(" ") || row.nameRaw;
  } else {
    term = row.setCode || titleCode(row.nameRaw) || cleanTitle(row.nameRaw).name || row.nameRaw;
  }
  return {
    view: id ? `https://www.ebay.de/itm/${id}` : null,
    revise: id ? `https://www.ebay.de/lstng?mode=ReviseItem&itemId=${id}` : null,
    search: `${SHOP}?_nkw=${encodeURIComponent(term)}`,
    manage: `https://www.ebay.de/sh/lst/active?keyword=${encodeURIComponent(term)}&source=filterbar&action=search`,
  };
}

/**
 * Cardmarket-Suche zur Karte: Yu-Gi-Oh mit Cardmarket-Code ohne DE/EN (MAMA-DE047 -> MAMA-047), bei Name/Code-
 * Konflikt der eindeutige Code zum Namen; Pokemon in der Pokemon-Sektion mit dem Kartennamen. Deutsche Karten
 * mit Sprachfilter Deutsch, englische mit Englisch; sonst gleiche harten Filter (Verkaeufer DE, ab NM).
 */
/**
 * Hinweis zum Cardmarket-Link: Seltenheit laut Titel und Anzahl der Cardmarket-Versionen. Cardmarket fuehrt jede Seltenheit einer Karte
 * als eigenes Produkt mit gleichem Namen; die Suche zeigt dann mehrere Treffer, und wer nicht auf die Seltenheit achtet, kauft die falsche
 * Version (Chris, 21.11.). Mehrdeutig = der Marktwert-Abgleich fand mehrere Versionen (marketRange.variants).
 */
export function cardmarketHint(row: Pick<SortimentRow, "nameRaw" | "market">): { rarity: string | null; variants: number | null; multi: boolean } {
  const rarity = rarityFromTitle(row.nameRaw);
  const variants = row.market?.range?.variants ?? null;
  const multi = variants != null && variants > 1;
  return { rarity, variants, multi };
}

/** Direktlink auf die Cardmarket-Produktseite einer Version (Pfad aus market/cardmarketDirekt.ts, serverseitig bestimmt). */
export function cardmarketDirektLink(row: Pick<SortimentRow, "setCode" | "nameRaw" | "codeName">, pfad: string, packQty = 1): string {
  // Produkt-ID aus dem Marktabgleich (Chris bestätigt 29.12.2026: Cardmarket leitet ?idProduct= auf die richtige Version weiter)
  const id = pfad.match(/^idProduct:(\d+)$/)?.[1];
  if (id) return `https://www.cardmarket.com/de/YuGiOh/Products?idProduct=${id}`;
  const language = isEnglishCard(row) ? "EN" : "DE";
  return buildCardmarketUrl(`https://www.cardmarket.com/de/YuGiOh/Products/Singles/${pfad}`, packQty, language);
}

export function cardmarketLink(row: Pick<SortimentRow, "setCode" | "nameRaw" | "codeName">, packQty = 1): string | null {
  const language = isEnglishCard(row) ? "EN" : "DE";
  if (isPokemonTitle(row.nameRaw)) {
    const p = pokemonParts(row.nameRaw);
    return buildCardmarketSearchUrl(p.name || row.nameRaw, packQty, { game: "Pokemon", language });
  }
  // Sammlungen, Mystery-Packs und Titel mit mehreren Codes sind keine einzelne Karte: kein Link statt einer falschen Suche.
  const codes = new Set(row.nameRaw.match(/\b[A-Z0-9]{2,6}-(?:25TH-)?[A-Z]{0,4}[A-Z0-9]?\d{1,3}[A-Z]?\b/g) ?? []);
  if (codes.size > 1 || /\b(Sammlung|Mystery|Bulk|Konvolut|Lot)\b/i.test(row.nameRaw)) return null;
  const code = row.codeName?.usedCode || row.setCode || titleCode(row.nameRaw);
  const term = code ? cardmarketCode(code) : cleanTitle(row.nameRaw).name;
  return buildCardmarketSearchUrl(term, packQty, { language });
}

/** Mengen ohne Nachkommastellen, wenn ganz; sonst auf zwei Stellen (krumme Mengen sollen auffallen). */
export function formatQty(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");
}

/**
 * Moegliche Doppelte: gleicher Set-Code, gleiche Seltenheit, gleiche Auflage und gleiche Packgroesse, aber verschiedene Namen
 * (z. B. "Fischborg-Strahlschuetze" und "Fischborg-Strahlschuetze Platinum SecR"). Nur nicht ausgeblendete Artikel.
 * Liefert je Artikel-ID den Gruppenschluessel; Einzelartikel kommen nicht vor.
 */
export function findDuplicateGroups(rows: Pick<SortimentRow, "articleId" | "setCode" | "nameRaw" | "hidden">[]): Map<string, string> {
  const groups = new Map<string, string[]>();
  for (const r of rows) {
    if (r.hidden || !r.setCode) continue;
    const t = cleanTitle(r.nameRaw);
    const key = [r.setCode.toUpperCase(), rarityFromTitle(r.nameRaw) ?? "", t.edition ?? "", t.pack].join("|");
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(r.articleId);
  }
  const out = new Map<string, string>();
  for (const [key, ids] of groups) if (ids.length >= 2) for (const id of ids) out.set(id, key);
  return out;
}

/**
 * Preis auf eine ,99-Stufe: bei Erhoehung auf die naechste ,99 darueber oder gleich, bei Senkung auf die naechste ,99 darunter oder gleich
 * (nie unter 4,99). Nur Anzeige in LEC; der Preis wird bei eBay von Hand geaendert (Chris: Preise enden auf ,99).
 */
export function to99(price: number, direction: "up" | "down"): number {
  return roundToStep99(price, direction);
}
