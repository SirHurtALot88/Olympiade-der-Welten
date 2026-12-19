import { mkdir, rename, writeFile, access } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { loadAliasMap } from "../pipeline/aliases";
import { ebayImageUrl, parseStorePage, parseTotalListings, storePageUrl, type StoreListing } from "./ebayStore";

const STORE_PAGE_SIZE = 48;
import { matchListingsToArticles, type ImageMatchKind } from "./match";
import { direkterAbgleichAktiv } from "../ebay/angeboteAbgleich";
import { YGO_CARDINFO_URL, buildSetCodeIndex, buildSetCodeTypeIndex, lookupCardType, lookupCardImageId, ygoImageUrl } from "./ygoprodeck";

/** Wie ein Artikel an sein Bild kam. "set_code" = YGOPRODeck-Rueckfall. */
export type ImageSourceKind = ImageMatchKind | "set_code";

/**
 * Holt die Kartenbilder und legt sie einmal im Volume ab.
 *
 * 1. Chris' eigene Fotos aus dem eBay-Shop (Vorrang, seine Wahl): Shopseite
 *    durchblaettern, jedes Angebot einem Artikel zuordnen (match.ts).
 * 2. Rueckfall YGOPRODeck ueber den Set-Code fuer Artikel, die bei eBay gerade
 *    nicht gelistet sind und noch kein eigenes Foto haben. Ein einmal geholtes
 *    eBay-Foto wird nie durch ein YGOPRODeck-Bild ersetzt.
 *
 * Geladen wird nur, was fehlt oder sich geaendert hat (Bildkennung imageGuid).
 * Ein zweiter Lauf laedt also fast nichts.
 */

export interface SyncOptions {
  /** Unter so vielen erkannten Angeboten wird nichts als beendet markiert (Schutz vor leerem/gedrosseltem Abruf). Standard 50. */
  minListingsForEnded?: number;
  imageDir: string;
  fetchFn?: typeof fetch;
  /** Obergrenze fuer Shopseiten (48 Angebote je Seite). */
  maxPages?: number;
  /** Pause zwischen zwei Shopseiten — nicht hektischer als ein Mensch. */
  pageDelayMs?: number;
  /** Alles neu laden, auch vorhandene Bilder. */
  force?: boolean;
  /** Den eBay-Shop gar nicht abrufen (eBay antwortet mit HTTP 403; Preise und Nummern kommen aus dem direkten Abgleich). Es bleiben die YGOPRODeck-Bilder. */
  ohneShop?: boolean;
  /** YGOPRODeck-Rueckfall abschalten. */
  skipFallback?: boolean;
}

export interface SyncReport {
  pages: number;
  /** Seiten, die auch nach Wiederholung leer blieben (eBay-Drosselung). */
  emptyPages: number[];
  listings: number;
  /** Artikel mit Bild aus diesem Lauf, je Weg. */
  matchedBy: Record<ImageSourceKind, number>;
  downloaded: number;
  unchanged: number;
  failed: { articleId: string; source: string; error: string }[];
  /** Angebote ohne passenden Artikel (Stichprobe, max. 50). */
  unmatchedSample: string[];
  unmatchedCount: number;
  /** Artikel, deren aktueller eBay-Preis in diesem Lauf gesetzt wurde. */
  priced: number;
  /** Artikel, die nicht mehr im Shop stehen (eBay-Preis geleert). */
  delisted: number;
  /** Neu bestimmte Kartentypen (fuer Kartenart und Ordner). */
  cardTypesSet: number;
  /** Neu als bei eBay beendet erkannt / davon ausgeblendet (ausverkauft). */
  ended: number;
  endedHidden: number;
  /** Artikel mit Set-Code, die auch YGOPRODeck nicht kennt (Stichprobe). */
  fallbackMissSample: string[];
  fallbackMissCount: number;
  articlesWithImage: number;
  articlesTotal: number;
  /** eBay-Shopseite nicht lesbar (Grund); die Kartenbilder kamen dann nur von YGOPRODeck, Preise blieben unverändert. */
  storeError?: string | null;
  startedAt: string;
  finishedAt: string;
}

const BROWSER_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
  "accept-language": "de-DE,de;q=0.9",
};

interface Job {
  articleId: string;
  guid: string;
  url: string;
  matchedBy: ImageSourceKind;
  ebayItemId: string | null;
  /** Normalpreis laut Shopseite, bei einer Aktion der Originalpreis (nur eBay-Jobs). */
  price: number | null;
  /** Aktionspreis, wenn eine Aktion läuft, sonst null. */
  salePrice?: number | null;
}

/** Kurzbeschreibung dessen, was eBay geliefert hat, damit ein Fehler seine Ursache verrät (Sperre, Fehlerseite oder neues Layout). */
export function describeStorePage(status: number, html: string): string {
  const title = (/<title[^>]*>([^<]{0,80})/i.exec(html)?.[1] ?? "").trim();
  const tiles = (html.match(/data-testid=["']?ig-\d{6,}/g) ?? []).length;
  const items = new Set(html.match(/\/itm\/\d{9,}/g) ?? []).size;
  const blocked = /Error Page|Access Denied|captcha|Pardon|robot/i.test(html);
  return `HTTP ${status}, ${html.length} Zeichen, Titel „${title || "ohne"}“, ${tiles} Kachel-Marker, ${items} Angebotslinks${blocked ? ", sieht nach Sperrseite aus" : ""}`;
}

export async function crawlStore(
  fetchFn: typeof fetch,
  maxPages: number,
  pageDelayMs: number
): Promise<{ listings: StoreListing[]; pages: number; emptyPages: number[] }> {
  const all = new Map<string, StoreListing>();
  const emptyPages: number[] = [];
  let pages = 0;
  let lastPage = maxPages;
  for (let page = 1; page <= lastPage; page++) {
    if (page > 1 && pageDelayMs > 0) await sleep(pageDelayMs);
    // eBay drosselt zwischendurch und liefert dann eine Seite ohne Angebote aus
    // (HTTP 200!). Eine leere Seite heisst deshalb nicht "Ende", sondern: warten,
    // nochmal. Das Ende steht fest, sobald Seite 1 die Gesamtzahl verraten hat.
    let found: StoreListing[] = [];
    let lastInfo = "";
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0) await sleep(pageDelayMs * 4 * 2 ** attempt);
      const res = await fetchFn(storePageUrl(page), { headers: BROWSER_HEADERS });
      if (!res.ok) {
        lastInfo = `HTTP ${res.status}`;
        continue;
      }
      const html = await res.text();
      lastInfo = describeStorePage(res.status, html);
      if (page === 1 && lastPage === maxPages) {
        const total = parseTotalListings(html);
        if (total) lastPage = Math.min(maxPages, Math.ceil(total / STORE_PAGE_SIZE));
      }
      found = parseStorePage(html);
      if (found.length > 0) break;
    }
    pages++;
    if (found.length === 0) {
      if (page === 1) throw new Error(`Auf der eBay-Shopseite wurden keine Angebote erkannt (gesperrt oder Seitenaufbau geändert?). eBay lieferte: ${lastInfo || "keine Antwort"}.`);
      emptyPages.push(page);
      continue;
    }
    for (const l of found) if (!all.has(l.itemId)) all.set(l.itemId, l);
  }
  return { listings: [...all.values()], pages, emptyPages };
}

export async function syncArticleImages(prisma: PrismaClient, options: SyncOptions): Promise<SyncReport> {
  const startedAt = new Date().toISOString();
  const fetchFn = options.fetchFn ?? fetch;

  const articles = await prisma.article.findMany({
    select: { id: true, nameNormalized: true, packQty: true, setCode: true, cardType: true, imageGuid: true, imageFile: true, imageMatchedBy: true },
  });
  const current = new Map(articles.map((a) => [a.id, a]));

  // --- 1. eBay ---------------------------------------------------------------
  // Sperrt eBay die Shopseite (HTTP 403), läuft der Rest trotzdem: sonst bekamen neue Karten auch kein YGOPRODeck-Bild (Chris, 03.12.2026).
  // Ohne Shop-Angebote bleiben Preise, „nicht mehr gelistet“ und „beendet“ unangetastet (die Wächter unten greifen bei 0 Angeboten).
  let storeError: string | null = null;
  let crawl: { listings: StoreListing[]; pages: number; emptyPages: number[] };
  try {
    crawl = options.ohneShop ? { listings: [], pages: 0, emptyPages: [] } : await crawlStore(fetchFn, options.maxPages ?? 100, options.pageDelayMs ?? 1000);
  } catch (e) {
    storeError = e instanceof Error ? e.message : String(e);
    crawl = { listings: [], pages: 0, emptyPages: [] };
  }
  const { listings, pages, emptyPages } = crawl;
  const facts = await prisma.ebayListingFact.findMany({
    where: { articleId: { not: null } },
    select: { ebayItemId: true, articleId: true },
  });
  const articleIdByItemId = new Map<string, string>();
  for (const f of facts) if (f.ebayItemId && f.articleId) articleIdByItemId.set(f.ebayItemId, f.articleId);
  const aliases = await loadAliasMap(prisma);
  const { assignments, unmatched } = matchListingsToArticles(listings, articles, articleIdByItemId, aliases);

  const jobs: Job[] = assignments.map((a) => ({
    articleId: a.articleId,
    guid: a.listing.imageGuid,
    url: ebayImageUrl(a.listing.imageGuid),
    matchedBy: a.matchedBy,
    ebayItemId: a.listing.itemId,
    price: a.listing.price,
    salePrice: a.listing.salePrice,
  }));

  // --- 2. YGOPRODeck fuer den Rest -------------------------------------------
  const covered = new Set(jobs.map((j) => j.articleId));
  const needFallback = articles.filter(
    (a) =>
      !covered.has(a.id) &&
      a.setCode &&
      // ein eigenes eBay-Foto bleibt, auch wenn das Angebot gerade nicht gelistet ist
      (!a.imageFile || a.imageMatchedBy === "set_code")
  );
  const fallbackMisses: string[] = [];
  // Kartentyp (Synchro, Xyz, Zauber ...) fuer Kartenart und Ordner: einmal je Artikel, aus derselben YGOPRODeck-Datei
  const needTypes = articles.filter((a) => a.setCode && !a.cardType);
  let cardTypesSet = 0;
  if (!options.skipFallback && (needFallback.length > 0 || needTypes.length > 0)) {
    const res = await fetchFn(YGO_CARDINFO_URL, { headers: BROWSER_HEADERS });
    if (!res.ok) throw new Error(`YGOPRODeck antwortet mit HTTP ${res.status}`);
    const cardInfo = await res.json();
    const index = buildSetCodeIndex(cardInfo);
    const typeIndex = buildSetCodeTypeIndex(cardInfo);
    for (const a of needTypes) {
      const type = lookupCardType(typeIndex, a.setCode!);
      if (type) {
        await prisma.article.update({ where: { id: a.id }, data: { cardType: type } });
        cardTypesSet++;
      }
    }
    for (const a of needFallback) {
      const cardId = lookupCardImageId(index, a.setCode!);
      if (cardId === null) {
        fallbackMisses.push(a.setCode!);
        continue;
      }
      jobs.push({ articleId: a.id, guid: `ygo:${cardId}`, url: ygoImageUrl(cardId), matchedBy: "set_code", ebayItemId: null, price: null });
    }
  }

  // --- 3. Laden und ablegen --------------------------------------------------
  await mkdir(options.imageDir, { recursive: true });
  const matchedBy: Record<ImageSourceKind, number> = { item_id: 0, name: 0, alias: 0, set_code: 0 };
  const failed: SyncReport["failed"] = [];
  let downloaded = 0;
  let unchanged = 0;

  // Aktuelle Angebotspreise zuerst und unabhaengig vom Bild: ein haengender Bilder-Abruf darf den VK nicht veralten lassen.
  const now = new Date();
  // Läuft der direkte eBay-Abgleich (angeboteAbgleich.ts), sind Preise, Nummern und „beendet“ dort die Wahrheit: der Shop-Abruf liefert nur noch Bilder.
  const direkt = await direkterAbgleichAktiv(prisma, now);
  const priced = direkt ? [] : jobs.filter((j) => j.ebayItemId && j.price !== null);
  // Alter eBay-Preis je Artikel: eine Aenderung wird als Preisaenderung mitgeschrieben (Anzeige "Preis vor X T geaendert").
  const oldEbayPrice = new Map(
    (await prisma.article.findMany({ where: { id: { in: priced.map((j) => j.articleId) } }, select: { id: true, ebayPrice: true } })).map((a) => [a.id, a.ebayPrice])
  );
  await runLimited(priced, 8, async (job) => {
    const before = oldEbayPrice.get(job.articleId);
    if (before != null && job.price !== null && Math.abs(before - job.price) > 0.004) {
      await prisma.priceChange.create({ data: { articleId: job.articleId, before, after: job.price } });
    }
    await prisma.article.update({
      where: { id: job.articleId },
      data: { ebayItemId: job.ebayItemId, ebayPrice: job.price, ebaySalePrice: job.salePrice ?? null, ebayPriceAt: now, ebayEndedAt: null },
    });
  });
  // Nicht mehr gelistet (und der Abruf war vollstaendig): kein aktueller eBay-Preis mehr.
  // Bei Drosselluecken (leere Seiten) oder einem auffaellig kleinen Abruf nichts loeschen.
  let delisted = 0;
  if (emptyPages.length === 0 && priced.length > 0) {
    const res = await prisma.article.updateMany({
      where: { ebayPrice: { not: null }, id: { notIn: priced.map((j) => j.articleId) } },
      data: { ebayPrice: null, ebaySalePrice: null, ebayPriceAt: null },
    });
    delisted = res.count;
  }

  // Bei eBay beendet: war dem eBay-Shop zugeordnet (Angebotsnummer oder Verkaufsbericht), steht aber nicht mehr auf der Shopseite.
  // Beim ERSTEN Erkennen werden diese Artikel ausgeblendet (auch mit Bestand: Chris will beendete nicht mehr im Sortiment); wer sie danach wieder einblendet, bleibt eingeblendet.
  // Nur bei vollstaendigem Abruf und plausibler Angebotszahl, sonst wuerde eine Drosselung alles ausblenden.
  // Chris, 13.11.: Festpreis-Angebote beendet eBay nicht (nur Auktionen) - was nicht mehr im Shop steht, ist wirklich weg.
  // Die am 13.11. noch mit Vorsicht (Bestand/Verkaeufe) eingeblendet gelassenen werden jetzt ebenfalls ausgeblendet.
  // Nur einmal je Prozessstart, damit ein spaeteres Wiedereinblenden von Hand bleibt.
  const g = globalThis as { __lecEndedBackfill?: boolean };
  if (!g.__lecEndedBackfill && now.getTime() < Date.parse("2026-11-16T00:00:00Z")) {
    g.__lecEndedBackfill = true;
    await prisma.article.updateMany({
      where: { hidden: false, ebayEndedAt: { gte: new Date("2026-11-13T00:00:00Z"), lt: new Date("2026-11-14T00:00:00Z") } },
      data: { hidden: true },
    });
  }
  let ended = 0;
  let endedHidden = 0;
  const listedIds = new Set(jobs.filter((j) => j.ebayItemId).map((j) => j.articleId));
  const pricedBefore = articles.length > 0 ? await prisma.article.count({ where: { OR: [{ ebayItemId: { not: null } }, { ebayEndedAt: { not: null } }] } }) : 0;
  if (!direkt && emptyPages.length === 0 && listedIds.size >= (options.minListingsForEnded ?? 50) && (options.minListingsForEnded !== undefined || listedIds.size >= pricedBefore * 0.3)) {
    const withFacts = (await prisma.ebayListingFact.findMany({ where: { articleId: { not: null } }, select: { articleId: true }, distinct: ["articleId"] })).map((f) => f.articleId as string);
    const candidates = await prisma.article.findMany({
      where: { ebayEndedAt: null, id: { notIn: [...listedIds] }, OR: [{ ebayItemId: { not: null } }, { id: { in: withFacts } }] },
      select: { id: true, stock: true },
    });
    ended = candidates.length;
    if (candidates.length > 0) {
      await prisma.article.updateMany({ where: { id: { in: candidates.map((c) => c.id) } }, data: { ebayEndedAt: now } });
      const soldOut = candidates.map((c) => c.id);
      if (soldOut.length > 0) {
        const res = await prisma.article.updateMany({ where: { id: { in: soldOut }, hidden: false }, data: { hidden: true } });
        endedHidden = res.count;
      }
    }
  }

  await runLimited(jobs, 4, async (job) => {
    const art = current.get(job.articleId)!;
    const fileName = `${job.articleId}.jpg`;
    const filePath = path.join(options.imageDir, fileName);

    const upToDate =
      !options.force && art.imageGuid === job.guid && art.imageFile === fileName && (await exists(filePath));

    if (!upToDate) {
      try {
        const res = await fetchFn(job.url, { headers: BROWSER_HEADERS });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const type = res.headers.get("content-type") ?? "";
        if (!type.startsWith("image/")) throw new Error(`kein Bild (${type || "ohne Typ"})`);
        const buf = Buffer.from(await res.arrayBuffer());
        const tmp = `${filePath}.tmp`;
        await writeFile(tmp, buf);
        await rename(tmp, filePath);
        downloaded++;
      } catch (e) {
        failed.push({ articleId: job.articleId, source: job.url, error: e instanceof Error ? e.message : String(e) });
        return;
      }
    } else {
      unchanged++;
    }
    matchedBy[job.matchedBy]++;

    // Nichts zu schreiben, wenn Bild und Eintrag schon stimmen: tausende unnötige Schreibzugriffe liefen sonst in die Sperre anderer Läufe
    // (Socket timeout, Protokoll 19.12.2026: „Kartenbilder“ 2 Fehler in Folge).
    if (upToDate && art.imageMatchedBy === job.matchedBy) return;
    await mitWiederholung(() =>
      prisma.article.update({
        where: { id: job.articleId },
        data: {
          imageGuid: job.guid,
          imageFile: fileName,
          imageMatchedBy: job.matchedBy,
          ...(upToDate ? {} : { imageFetchedAt: new Date() }),
        },
      })
    );
  });

  const articlesWithImage = await prisma.article.count({ where: { imageFile: { not: null } } });

  return {
    storeError,
    pages,
    emptyPages,
    listings: listings.length,
    matchedBy,
    downloaded,
    unchanged,
    failed,
    unmatchedSample: unmatched.slice(0, 50).map((l) => l.title),
    unmatchedCount: unmatched.length,
    priced: priced.length,
    delisted,
    ended,
    endedHidden,
    fallbackMissSample: fallbackMisses.slice(0, 50),
    fallbackMissCount: fallbackMisses.length,
    articlesWithImage,
    cardTypesSet,
    articlesTotal: articles.length,
    startedAt,
    finishedAt: new Date().toISOString(),
  };
}

async function runLimited<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Ein Schreibzugriff, der an einer Datenbanksperre scheitert (Socket timeout), wird nach kurzer Pause wiederholt. */
async function mitWiederholung<T>(fn: () => Promise<T>, versuche = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (i >= versuche || !/timeout|locked|busy/i.test(msg)) throw e;
      await sleep(2000 * i);
    }
  }
}
