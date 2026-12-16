import type { PrismaClient } from "@prisma/client";
import { EbayError, getAccessToken } from "./oauth";
import { TRADING_URL, tradingHeaders } from "./trading";
import { checkAck } from "./vatTest";

/**
 * Angebot bei eBay beenden (Chris, 15.12.2026: Ladenhüter aus der Liste beenden, mit Bestätigung). Trading-API `EndFixedPriceItem`
 * mit Grund "NotAvailable"; Bestand, Preis und alles andere bleiben unberührt. Nur Artikel, die in LEC zum Auslisten markiert sind
 * (Drawer-Knopf), und nur nach ausdrücklicher Bestätigung in der Oberfläche. In LEC wird nichts gelöscht: der Artikel bleibt mit
 * Beendet-Datum erhalten und in allen Auswertungen.
 */

type FetchFn = typeof fetch;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const buildEndRequest = (itemId: string) => `<?xml version="1.0" encoding="utf-8"?>
<EndFixedPriceItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ItemID>${itemId}</ItemID>
  <EndingReason>NotAvailable</EndingReason>
</EndFixedPriceItemRequest>`;

export type BeendenStatus = "beendet" | "schon_beendet" | "fehler" | "uebersprungen";
export interface BeendenErgebnis {
  articleId: string;
  itemId: string | null;
  status: BeendenStatus;
  meldung?: string;
}

/** Ein Angebot beenden. Ohne Markierung "zum Auslisten" oder ohne eBay-Nummer wird nichts gesendet. */
export async function beendeEbayAngebot(prisma: PrismaClient, articleId: string, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<BeendenErgebnis> {
  const art = await prisma.article.findUnique({ where: { id: articleId }, select: { id: true, ebayItemId: true, delistMarkedAt: true, ebayEndedAt: true } });
  if (!art) return { articleId, itemId: null, status: "uebersprungen", meldung: "Artikel nicht gefunden." };
  if (!art.delistMarkedAt) return { articleId, itemId: art.ebayItemId, status: "uebersprungen", meldung: "Nicht zum Auslisten markiert." };
  if (!art.ebayItemId || !/^\d{9,15}$/.test(art.ebayItemId)) return { articleId, itemId: art.ebayItemId, status: "uebersprungen", meldung: "Keine eBay-Nummer bekannt." };
  if (art.ebayEndedAt) return { articleId, itemId: art.ebayItemId, status: "schon_beendet" };
  try {
    const token = await getAccessToken(prisma, fetchFn, now);
    let res: Response;
    try {
      res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, "EndFixedPriceItem"), body: buildEndRequest(art.ebayItemId) });
    } catch (e) {
      throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${msg(e)}`);
    }
    const xml = await res.text();
    let schon = false;
    try {
      checkAck(xml);
    } catch (e) {
      // 1047: Angebot ist bei eBay schon beendet (z. B. von Hand).
      if (e instanceof EbayError && /\(1047\)/.test(e.message)) schon = true;
      else throw e;
    }
    await prisma.article.update({ where: { id: art.id }, data: { ebayEndedAt: now, ebayActive: false } });
    return { articleId, itemId: art.ebayItemId, status: schon ? "schon_beendet" : "beendet" };
  } catch (e) {
    return { articleId, itemId: art.ebayItemId, status: "fehler", meldung: msg(e) };
  }
}
