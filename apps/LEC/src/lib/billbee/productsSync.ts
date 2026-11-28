import type { PrismaClient } from "@prisma/client";
import { BillbeeClient, type BillbeeConfig } from "./client";
import { loadBillbeeConfig } from "./credentials";
import { deactivateMissing, persistMasters } from "./masters";
import { mapProduct, type MasterProduct } from "./map";
import { BillbeeNotConfigured } from "./sync";
import { recordPurchases } from "./purchases";

export interface ProductsSyncReport {
  products: number;
  deactivated: number;
  ebayItemIds: number;
  minStockCount: number;
  purchasesDetected: number;
  startedAt: string;
  finishedAt: string;
}

/**
 * Abruf "nur Artikelstamm": Artikel, Bestand, VK, EK, Mindest-/Soll-Bestand und eBay-Nummern neu aus Billbee. Keine Bestellungen und keine
 * Neuberechnung der Verkaufsfenster. Gedacht fuer den Fall, dass in Billbee Preise oder Einkaufspreise gepflegt wurden.
 */
export async function syncBillbeeProducts(
  prisma: PrismaClient,
  opts: { config?: BillbeeConfig | null; fetchFn?: typeof fetch; minGapMs?: number; sleep?: (ms: number) => Promise<void>; now?: Date } = {}
): Promise<ProductsSyncReport> {
  const config = opts.config === undefined ? (await loadBillbeeConfig(prisma)).config : opts.config;
  if (!config) throw new BillbeeNotConfigured();
  const startedAt = new Date().toISOString();
  const client = new BillbeeClient(config, { fetchFn: opts.fetchFn, minGapMs: opts.minGapMs, sleep: opts.sleep });
  const raw = await client.getAll<Record<string, unknown>>("/products", {}, 250, 400);
  const masters = raw.map(mapProduct).filter((m): m is MasterProduct => m !== null);
  if (masters.length === 0) throw new Error("Billbee lieferte keinen Artikel: der Bestand bleibt unveraendert.");
  const { artikelPersist, ebayIds, minStockCount } = await persistMasters(prisma, masters);
  const purchasesDetected = await recordPurchases(prisma, artikelPersist.stockIncreases, artikelPersist.previousApiRunAt, opts.now ?? new Date());
  const deactivated = await deactivateMissing(prisma, masters);
  return { products: masters.length, deactivated, ebayItemIds: ebayIds, minStockCount, purchasesDetected, startedAt, finishedAt: new Date().toISOString() };
}
