import type { PrismaClient } from "@prisma/client";
import { EbayError, getAccessToken } from "./oauth";
import { TRADING_URL, tradingHeaders } from "./trading";
import { checkAck, parseItemVat } from "./vatTest";

/**
 * VK direkt bei eBay setzen (Chris 09.12.2026: „VK übernehmen soll den Preis direkt in eBay anpassen … im Drawer direkt im Artikel den Preis
 * umstellen“). Trading-API `ReviseItem` mit NUR `StartPrice`; Bestand, Titel und alles andere bleiben unberührt (Bestand setzt LEC nie bei eBay).
 * Preise gehen in Euro-Schritten mit der Endung ,99 (Chris' Preisregel). Danach liest LEC das Angebot zurück und merkt sich den neuen VK.
 */

type FetchFn = typeof fetch;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Preis gültig: größer 0, höchstens 9.999 €, Endung ,99. Rückgabe: Fehlermeldung oder null. */
export function preisFehler(price: number): string | null {
  if (!Number.isFinite(price) || price <= 0) return "Der Preis muss größer als 0 sein.";
  if (price > 9999) return "Der Preis ist zu hoch.";
  const cents = Math.round(price * 100) % 100;
  if (cents !== 99) return "Preise enden auf ,99 (Euro-Schritte).";
  return null;
}

export const buildRevisePriceRequest = (itemId: string, price: number) => `<?xml version="1.0" encoding="utf-8"?>
<ReviseItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <Item>
    <ItemID>${itemId}</ItemID>
    <StartPrice currencyID="EUR">${price.toFixed(2)}</StartPrice>
  </Item>
</ReviseItemRequest>`;

const buildGetItem = (itemId: string) => `<?xml version="1.0" encoding="utf-8"?>
<GetItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ItemID>${itemId}</ItemID>
  <DetailLevel>ReturnAll</DetailLevel>
</GetItemRequest>`;

/**
 * Schlanke Abfrage (Chris 29.12.2026: „verbessere die Performance vom Übertragen von Preisen“): Für Preis und Menge reicht ein Bruchteil der
 * Antwort. `DetailLevel ReturnAll` schickt Beschreibung, Merkmale und Bilder mit (gemessen 0,6 bis 1,6 s je Abfrage); mit `OutputSelector`
 * kommen nur Preis und Menge zurück. Liefert eBay so keinen Preis, fragt `holeAngebot` einmal mit der vollen Abfrage nach.
 */
export const buildGetItemSchlank = (itemId: string) => `<?xml version="1.0" encoding="utf-8"?>
<GetItemRequest xmlns="urn:ebay:apis:eBLBaseComponents">
  <ItemID>${itemId}</ItemID>
  <OutputSelector>Item.ItemID</OutputSelector>
  <OutputSelector>Item.StartPrice</OutputSelector>
  <OutputSelector>Item.Quantity</OutputSelector>
</GetItemRequest>`;

/** StartPrice aus einer GetItem-Antwort. */
export function startPriceOf(xml: string): number | null {
  const m = /<StartPrice[^>]*>([\d.]+)<\/StartPrice>/.exec(xml);
  return m ? Number(m[1]) : null;
}

async function call(token: string, name: string, body: string, fetchFn: FetchFn): Promise<string> {
  let res: Response;
  try {
    res = await fetchFn(TRADING_URL, { method: "POST", headers: tradingHeaders(token, name), body });
  } catch (e) {
    throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${msg(e)}`);
  }
  const text = await res.text();
  if (!res.ok && !text.includes("<Ack>")) throw new EbayError(`eBay antwortet mit Fehler ${res.status}.`, res.status);
  return text;
}

/** Angebot lesen (Preis, Menge): erst schlank, ohne Preis in der Antwort einmal voll. Wirft bei einer eBay-Ablehnung. */
async function holeAngebot(token: string, itemId: string, fetchFn: FetchFn): Promise<string> {
  const schlank = await call(token, "GetItem", buildGetItemSchlank(itemId), fetchFn);
  if (schlank.includes("<Ack>")) {
    checkAck(schlank);
    if (startPriceOf(schlank) !== null) return schlank;
  }
  const voll = await call(token, "GetItem", buildGetItem(itemId), fetchFn);
  checkAck(voll);
  return voll;
}

/** Aktueller Preis des Angebots direkt bei eBay (nur lesen). Dient der Kontrolle nach einem Verbindungsfehler beim Setzen. */
export async function leseEbayPreis(prisma: PrismaClient, articleId: string, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<{ itemId: string; preis: number | null }> {
  const art = await prisma.article.findUnique({ where: { id: articleId }, select: { ebayItemId: true } });
  if (!art?.ebayItemId) throw new EbayError("Zu diesem Artikel kennt LEC kein eBay-Angebot.");
  const token = await getAccessToken(prisma, fetchFn, now);
  const xml = await holeAngebot(token, art.ebayItemId, fetchFn);
  return { itemId: art.ebayItemId, preis: startPriceOf(xml) };
}

/** So alt darf der gemerkte eBay-Preis sein, damit „VK setzen“ ihn als Vorher-Preis nimmt statt eBay zu fragen (Abgleich läuft stündlich). */
export const VORHER_FRISCH_MS = 2 * 60 * 60_000;

export interface PreisErgebnis {
  articleId: string;
  itemId: string;
  vorher: number | null;
  nachher: number;
  /** Hinweise von eBay (Ack Warning). */
  hinweise: string[];
}

/** Preis eines Artikels bei eBay setzen, zurücklesen, in LEC merken (ebayPrice, PriceChange). Wirft EbayError mit deutscher Meldung. */
export async function setzeEbayPreis(prisma: PrismaClient, articleId: string, price: number, fetchFn: FetchFn = fetch, now: Date = new Date(), grund?: string): Promise<PreisErgebnis> {
  const fehler = preisFehler(price);
  if (fehler) throw new EbayError(fehler);
  const art = await prisma.article.findUnique({ where: { id: articleId }, select: { id: true, ebayItemId: true, ebayPrice: true, ebayPriceAt: true, currentVk: true } });
  if (!art) throw new EbayError("Artikel nicht gefunden.");
  if (!art.ebayItemId) throw new EbayError("Zu diesem Artikel kennt LEC kein eBay-Angebot.");
  const token = await getAccessToken(prisma, fetchFn, now);
  // Vorher-Preis: Kennt LEC den eBay-Preis von höchstens VORHER_FRISCH_MS (stündlicher Abgleich oder eigener Klick), spart das eine eBay-Abfrage
  // (gemessen gut 1 s je Abfrage, Chris 29.12.2026: Performance). Sonst wie bisher bei eBay lesen, dann auch mit Mengen-Vergleich.
  const frisch = art.ebayPrice !== null && art.ebayPrice > 0 && art.ebayPriceAt !== null && now.getTime() - art.ebayPriceAt.getTime() < VORHER_FRISCH_MS;
  const vorherXml = frisch ? null : await holeAngebot(token, art.ebayItemId, fetchFn);
  const vorher = (vorherXml ? startPriceOf(vorherXml) : null) ?? art.ebayPrice ?? art.currentVk ?? null;
  const mengeVorher = vorherXml ? parseItemVat(vorherXml).quantity : null;
  const hinweise = checkAck(await call(token, "ReviseItem", buildRevisePriceRequest(art.ebayItemId, price), fetchFn));
  const nachXml = await holeAngebot(token, art.ebayItemId, fetchFn);
  const gelesen = startPriceOf(nachXml);
  if (gelesen === null || Math.abs(gelesen - price) > 0.005) throw new EbayError(`eBay meldet nach dem Ändern ${gelesen ?? "keinen"} Preis statt ${price.toFixed(2)} €. Bitte das Angebot prüfen.`);
  const mengeNach = parseItemVat(nachXml).quantity;
  if (mengeVorher !== null && mengeNach !== null && mengeVorher !== mengeNach) hinweise.push(`Achtung: Die Menge bei eBay hat sich von ${mengeVorher} auf ${mengeNach} geändert (nicht durch LEC).`);
  await prisma.$transaction([
    // currentVk ist der VK, den LEC überall zeigt (sonst aus dem Billbee-Artikelstamm); vkGesetztAt schützt ihn, bis Billbee den Preis aus eBay übernommen hat.
    prisma.article.update({ where: { id: art.id }, data: { ebayPrice: price, ebayPriceAt: now, currentVk: price, vkGesetztAt: now } }),
    ...(vorher !== null && Math.abs(vorher - price) > 0.005 ? [prisma.priceChange.create({ data: { articleId: art.id, at: now, before: vorher, after: price, ...(grund ? { reason: grund } : {}) } })] : []),
  ]);
  return { articleId: art.id, itemId: art.ebayItemId, vorher, nachher: price, hinweise };
}

export interface AngebotPreisErgebnis {
  itemId: string;
  vorher: number | null;
  nachher: number;
  hinweise: string[];
}

/**
 * Preis EINES eBay-Angebots setzen, auch ohne LEC-Artikel (Seite „Sonstige Artikel“, Privatverkäufe). Gleicher Ablauf wie `setzeEbayPreis`
 * (nur StartPrice, danach zurücklesen und prüfen); gibt es zur Nummer doch einen LEC-Artikel, wird der VK dort mit nachgezogen.
 */
export async function setzeEbayPreisFuerAngebot(prisma: PrismaClient, itemId: string, price: number, fetchFn: FetchFn = fetch, now: Date = new Date()): Promise<AngebotPreisErgebnis> {
  const fehler = preisFehler(price);
  if (fehler) throw new EbayError(fehler);
  if (!/^\d{6,15}$/.test(itemId)) throw new EbayError("Ungültige eBay-Angebotsnummer.");
  const token = await getAccessToken(prisma, fetchFn, now);
  const vorherXml = await holeAngebot(token, itemId, fetchFn);
  const vorher = startPriceOf(vorherXml);
  const mengeVorher = parseItemVat(vorherXml).quantity;
  const hinweise = checkAck(await call(token, "ReviseItem", buildRevisePriceRequest(itemId, price), fetchFn));
  const nachXml = await holeAngebot(token, itemId, fetchFn);
  const gelesen = startPriceOf(nachXml);
  if (gelesen === null || Math.abs(gelesen - price) > 0.005) throw new EbayError(`eBay meldet nach dem Ändern ${gelesen ?? "keinen"} Preis statt ${price.toFixed(2)} €. Bitte das Angebot prüfen.`);
  const mengeNach = parseItemVat(nachXml).quantity;
  if (mengeVorher !== null && mengeNach !== null && mengeVorher !== mengeNach) hinweise.push(`Achtung: Die Menge bei eBay hat sich von ${mengeVorher} auf ${mengeNach} geändert (nicht durch LEC).`);
  const art = await prisma.article.findFirst({ where: { ebayItemId: itemId }, select: { id: true } });
  if (art) {
    await prisma.$transaction([
      prisma.article.update({ where: { id: art.id }, data: { ebayPrice: price, ebayPriceAt: now, currentVk: price, vkGesetztAt: now } }),
      ...(vorher !== null && Math.abs(vorher - price) > 0.005 ? [prisma.priceChange.create({ data: { articleId: art.id, at: now, before: vorher, after: price } })] : []),
    ]);
  }
  return { itemId, vorher, nachher: price, hinweise };
}
