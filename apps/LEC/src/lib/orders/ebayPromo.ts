import type { PrismaClient } from "@prisma/client";
import { DEFAULT_EBAY_PROMO, type EbayPromo } from "./rating";

const KEY = "ebayPromo";

/** Aktuelle Gebuehrenaktion. Ohne gespeicherten Wert gilt die Aktion vom 24.11. (4,9 % + 0,10 €) ohne bekanntes Ende. `null` = Aktion ausgeschaltet. */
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
