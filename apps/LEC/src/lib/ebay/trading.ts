import { EbayError } from "./oauth";

/**
 * Trading API (XML), nur lesend: `GetMyeBaySelling` mit der Liste der aktiven Angebote.
 * Die Anmeldung laeuft ueber das OAuth-Token im Header `X-EBAY-API-IAF-TOKEN`.
 */

export const TRADING_URL = "https://api.ebay.com/ws/api.dll";
export const COMPATIBILITY_LEVEL = "1193";
/** eBay Deutschland. */
export const SITE_ID = "77";
export const PAGE_SIZE = 200;

export interface EbayListing {
  itemId: string;
  title: string;
  price: number | null;
  quantity: number | null;
  watchCount: number;
  /** Normalpreis während einer eBay-Aktion (PromotionalSaleDetails/DiscountPriceInfo); null = keine Aktion, dann ist `price` der Normalpreis. */
  originalPrice?: number | null;
  /** Bestandseinheit (SKU) des Angebots, falls gesetzt. */
  sku?: string | null;
  /** Angebotsstart laut eBay (ISO), falls geliefert. */
  startTime?: string | null;
  /** Bild-URL des Angebots (PictureDetails/GalleryURL, sonst erstes PictureURL), falls eBay sie liefert. */
  bildUrl?: string | null;
}

export interface SellingPage {
  items: EbayListing[];
  totalPages: number;
  totalEntries: number;
}

function xmlUnescape(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Erster Textwert eines Elements (ohne Namensraeume, ohne Attribute-Auswertung). */
function tag(xml: string, name: string): string | null {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? xmlUnescape(m[1].trim()) : null;
}

function num(v: string | null): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Wertet eine Antwort von GetMyeBaySelling (ActiveList) aus. Wirft bei Ack=Failure mit deutscher Meldung. */
export function parseMyeBaySelling(xml: string): SellingPage {
  const ack = tag(xml, "Ack");
  if (ack === "Failure") {
    const code = tag(xml, "ErrorCode");
    const msg = tag(xml, "LongMessage") ?? tag(xml, "ShortMessage") ?? "unbekannter Fehler";
    throw new EbayError(tradingErrorMessage(code, msg));
  }
  const active = /<ActiveList(?:\s[^>]*)?>([\s\S]*?)<\/ActiveList>/.exec(xml)?.[1] ?? "";
  const items: EbayListing[] = [];
  for (const m of active.matchAll(/<Item(?:\s[^>]*)?>([\s\S]*?)<\/Item>/g)) {
    const block = m[1];
    const itemId = tag(block, "ItemID");
    if (!itemId) continue;
    const status = /<SellingStatus(?:\s[^>]*)?>([\s\S]*?)<\/SellingStatus>/.exec(block)?.[1] ?? "";
    const price = num(tag(status, "CurrentPrice"));
    const promo = /<PromotionalSaleDetails(?:\s[^>]*)?>([\s\S]*?)<\/PromotionalSaleDetails>/.exec(status)?.[1] ?? "";
    const discount = /<DiscountPriceInfo(?:\s[^>]*)?>([\s\S]*?)<\/DiscountPriceInfo>/.exec(block)?.[1] ?? "";
    const original = num(tag(promo, "OriginalPrice")) ?? num(tag(discount, "OriginalRetailPrice"));
    const listingDetails = /<ListingDetails(?:\s[^>]*)?>([\s\S]*?)<\/ListingDetails>/.exec(block)?.[1] ?? "";
    items.push({
      itemId,
      title: tag(block, "Title") ?? "",
      price,
      quantity: num(tag(block, "QuantityAvailable")) ?? num(tag(block, "Quantity")),
      watchCount: num(tag(block, "WatchCount")) ?? 0,
      originalPrice: original !== null && price !== null && original > price + 0.004 ? original : null,
      sku: tag(block, "SKU") || null,
      startTime: tag(listingDetails, "StartTime"),
      bildUrl: tag(block, "GalleryURL") || tag(block, "PictureURL") || null,
    });
  }
  const pagination = /<PaginationResult(?:\s[^>]*)?>([\s\S]*?)<\/PaginationResult>/.exec(active)?.[1] ?? "";
  return {
    items,
    totalPages: num(tag(pagination, "TotalNumberOfPages")) ?? (items.length ? 1 : 0),
    totalEntries: num(tag(pagination, "TotalNumberOfEntries")) ?? items.length,
  };
}

export function tradingErrorMessage(code: string | null, message: string): string {
  if (code === "931" || code === "932" || /token/i.test(message))
    return `eBay lehnt das Anmelde-Token ab (${code ?? "?"}). Bitte neu mit eBay verbinden.`;
  if (code === "218" || /limit|exceeded/i.test(message)) return `Das Aufruflimit von eBay ist erreicht (${message}). Später noch einmal versuchen.`;
  return `eBay meldet einen Fehler${code ? ` (${code})` : ""}: ${message}`;
}

/** Anfrage fuer eine Seite der aktiven Angebote. Kein Schreibzugriff. */
export function buildMyeBaySellingRequest(page: number): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<GetMyeBaySellingRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ActiveList>
    <Include>true</Include>
    <Pagination>
      <EntriesPerPage>${PAGE_SIZE}</EntriesPerPage>
      <PageNumber>${page}</PageNumber>
    </Pagination>
  </ActiveList>
</GetMyeBaySellingRequest>`;
}

export function tradingHeaders(accessToken: string, callName: string): Record<string, string> {
  return {
    "Content-Type": "text/xml",
    "X-EBAY-API-IAF-TOKEN": accessToken,
    "X-EBAY-API-CALL-NAME": callName,
    "X-EBAY-API-SITEID": SITE_ID,
    "X-EBAY-API-COMPATIBILITY-LEVEL": COMPATIBILITY_LEVEL,
  };
}

/** Alle aktiven Angebote, Seite fuer Seite (200 je Seite). */
export async function fetchActiveListings(accessToken: string, fetchFn: typeof fetch = fetch, maxPages = 100): Promise<EbayListing[]> {
  const all: EbayListing[] = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages && page <= maxPages; page++) {
    let res: Response;
    try {
      res = await fetchFn(TRADING_URL, {
        method: "POST",
        headers: tradingHeaders(accessToken, "GetMyeBaySelling"),
        body: buildMyeBaySellingRequest(page),
      });
    } catch (e) {
      throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`);
    }
    const text = await res.text();
    if (!res.ok && !text.includes("<Ack>")) throw new EbayError(`eBay antwortet mit Fehler ${res.status}.`, res.status);
    const parsed = parseMyeBaySelling(text);
    all.push(...parsed.items);
    totalPages = parsed.totalPages;
  }
  return all;
}
