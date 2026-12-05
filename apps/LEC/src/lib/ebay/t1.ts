import type { PrismaClient } from "@prisma/client";
import { getAccessToken } from "./oauth";
import { fetchActiveListings, type EbayListing } from "./trading";

/**
 * Test T1: Sind die aktiven eBay-Angebote dieselben wie die Artikel in LEC mit `ebayItemId`?
 * Reine Rechnung (`abgleichT1`) getrennt vom Laden und Speichern.
 */

export interface T1Result {
  at: string;
  /** Aktive Angebote bei eBay. */
  ebayActive: number;
  /** Davon einem aktiven LEC-Artikel zugeordnet. */
  matched: number;
  /** Aktive LEC-Artikel mit eBay-Nummer, zu denen eBay kein aktives Angebot meldet. */
  lecWithoutEbay: number;
  /** Aktive Angebote bei eBay, die kein LEC-Artikel hat. */
  ebayWithoutLec: number;
  /** Summe der Beobachter (WatchCount) aller aktiven Angebote. */
  watchersTotal: number;
  /** Je Gruppe hoechstens zehn Beispiele (Nummer, Name). */
  samples: {
    lecWithoutEbay: { itemId: string; name: string }[];
    ebayWithoutLec: { itemId: string; title: string }[];
  };
  /** true, wenn eBay-Zahl und Zuordnung zu 100 % aufgehen. */
  allMatch: boolean;
}

export interface LecArticleRef {
  ebayItemId: string | null;
  nameRaw: string;
  active: boolean;
}

const SAMPLE_LIMIT = 10;

export function abgleichT1(ebay: EbayListing[], articles: LecArticleRef[], now: Date = new Date()): T1Result {
  const lec = new Map<string, LecArticleRef>();
  for (const a of articles) if (a.active && a.ebayItemId) lec.set(a.ebayItemId.trim(), a);
  const ebayIds = new Set<string>();
  let matched = 0;
  let watchers = 0;
  const onlyEbay: EbayListing[] = [];
  for (const l of ebay) {
    if (ebayIds.has(l.itemId)) continue; // doppelte Zeile in der Antwort nicht doppelt zaehlen
    ebayIds.add(l.itemId);
    watchers += l.watchCount;
    if (lec.has(l.itemId)) matched++;
    else onlyEbay.push(l);
  }
  const onlyLec = [...lec.entries()].filter(([id]) => !ebayIds.has(id));
  return {
    at: now.toISOString(),
    ebayActive: ebayIds.size,
    matched,
    lecWithoutEbay: onlyLec.length,
    ebayWithoutLec: onlyEbay.length,
    watchersTotal: watchers,
    samples: {
      lecWithoutEbay: onlyLec.slice(0, SAMPLE_LIMIT).map(([itemId, a]) => ({ itemId, name: a.nameRaw })),
      ebayWithoutLec: onlyEbay.slice(0, SAMPLE_LIMIT).map((l) => ({ itemId: l.itemId, title: l.title })),
    },
    allMatch: onlyLec.length === 0 && onlyEbay.length === 0,
  };
}

const KEY = "ebay.t1";

export async function loadT1Result(prisma: PrismaClient): Promise<T1Result | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T1Result;
  } catch {
    return null;
  }
}

/** Fuehrt T1 aus (nur lesend bei eBay) und speichert das Ergebnis in AppSetting. */
export async function runT1(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date()): Promise<T1Result> {
  const token = await getAccessToken(prisma, fetchFn, now);
  const listings = await fetchActiveListings(token, fetchFn);
  const articles = await prisma.article.findMany({ where: { ebayItemId: { not: null } }, select: { ebayItemId: true, nameRaw: true, active: true } });
  const result = abgleichT1(listings, articles, now);
  const value = JSON.stringify(result);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return result;
}
