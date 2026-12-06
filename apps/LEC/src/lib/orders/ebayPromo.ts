import type { PrismaClient } from "@prisma/client";
import { DEFAULT_AD_RATE, DEFAULT_EBAY_PROMO, type EbayPromo } from "../pricing/ebayFees";
import { DEFAULT_ORDER_SHIPPING, type OrderShippingSettings } from "./rating";

export { DEFAULT_AD_RATE };

const KEY = "ebayPromo";

/** Aktuelle Gebuehrenaktion (die EINE Quelle fuer Satz, Festbetrag und Ende). Ohne gespeicherten Wert gilt die Aktion vom 24.11. (4,9 % + 0,10 € je Bestellung) bis 31.03.2027. `null` = Aktion ausgeschaltet. */
export async function loadEbayPromo(prisma: PrismaClient): Promise<EbayPromo | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return DEFAULT_EBAY_PROMO;
  try {
    const v = JSON.parse(row.value) as Partial<EbayPromo> & { enabled?: boolean };
    if (v.enabled === false) return null;
    const rate = typeof v.rate === "number" && v.rate >= 0 && v.rate < 1 ? v.rate : DEFAULT_EBAY_PROMO.rate;
    const fixedPerOrder = typeof v.fixedPerOrder === "number" && v.fixedPerOrder >= 0 ? v.fixedPerOrder : DEFAULT_EBAY_PROMO.fixedPerOrder;
    const until = typeof v.until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.until) ? v.until : null;
    return { rate, fixedPerOrder, until };
  } catch {
    return DEFAULT_EBAY_PROMO;
  }
}

export async function saveEbayPromo(prisma: PrismaClient, promo: (EbayPromo & { enabled?: boolean }) | null): Promise<void> {
  const value = JSON.stringify(promo === null ? { enabled: false } : promo);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

const ADS_KEY = "ebayAds";

/**
 * Der EINE globale Anzeigensatz (netto, Anteil vom Umsatz, Durchschnitt ueber alle Verkaeufe). Vorgabe 9,2 % aus der Messung vom 02.12.2026,
 * Herleitung bei `DEFAULT_AD_RATE` (pricing/ebayFees.ts). Je Angebot geht der Satz aus `AdRate` vor (`effectiveAdRate`).
 */
export async function loadAdRate(prisma: PrismaClient): Promise<number> {
  const row = await prisma.appSetting.findUnique({ where: { key: ADS_KEY } });
  if (!row) return DEFAULT_AD_RATE;
  try {
    const v = JSON.parse(row.value) as { rate?: unknown };
    return typeof v.rate === "number" && v.rate >= 0 && v.rate < 0.5 ? v.rate : DEFAULT_AD_RATE;
  } catch {
    return DEFAULT_AD_RATE;
  }
}

export async function saveAdRate(prisma: PrismaClient, rate: number): Promise<void> {
  const value = JSON.stringify({ rate });
  await prisma.appSetting.upsert({ where: { key: ADS_KEY }, create: { key: ADS_KEY, value }, update: { value } });
}

const SHIP_KEY = "orderShipping";

/** Porto je Bestellung (Inland: Einschreiben Einwurf + Briefmarke, Ausland: Brief kompakt international + Tracking). */
export async function loadOrderShipping(prisma: PrismaClient): Promise<OrderShippingSettings> {
  const row = await prisma.appSetting.findUnique({ where: { key: SHIP_KEY } });
  if (!row) return DEFAULT_ORDER_SHIPPING;
  try {
    const v = JSON.parse(row.value) as Partial<OrderShippingSettings>;
    const num = (x: unknown, d: number, max: number) => (typeof x === "number" && x >= 0 && x <= max ? x : d);
    return {
      domesticLetter: num(v.domesticLetter, DEFAULT_ORDER_SHIPPING.domesticLetter, 20),
      domesticLetterHigh: num(v.domesticLetterHigh, DEFAULT_ORDER_SHIPPING.domesticLetterHigh, 20),
      domesticHighShare: num(v.domesticHighShare, DEFAULT_ORDER_SHIPPING.domesticHighShare, 1),
      domesticRegisteredFrom: num(v.domesticRegisteredFrom, DEFAULT_ORDER_SHIPPING.domesticRegisteredFrom, 1000),
      domesticStamp: num(v.domesticStamp, DEFAULT_ORDER_SHIPPING.domesticStamp, 20),
      domesticRegistered: num(v.domesticRegistered, DEFAULT_ORDER_SHIPPING.domesticRegistered, 20),
      domesticRegisteredShare: num(v.domesticRegisteredShare, DEFAULT_ORDER_SHIPPING.domesticRegisteredShare, 1),
      foreignLetter: num(v.foreignLetter, DEFAULT_ORDER_SHIPPING.foreignLetter, 30),
      foreignTracking: num(v.foreignTracking, DEFAULT_ORDER_SHIPPING.foreignTracking, 30),
      foreignBuyerPays: num(v.foreignBuyerPays, DEFAULT_ORDER_SHIPPING.foreignBuyerPays, 50),
      foreignUntrackedBelow: num(v.foreignUntrackedBelow, DEFAULT_ORDER_SHIPPING.foreignUntrackedBelow, 1000),
    };
  } catch {
    return DEFAULT_ORDER_SHIPPING;
  }
}

export async function saveOrderShipping(prisma: PrismaClient, v: OrderShippingSettings): Promise<void> {
  const value = JSON.stringify(v);
  await prisma.appSetting.upsert({ where: { key: SHIP_KEY }, create: { key: SHIP_KEY, value }, update: { value } });
}
