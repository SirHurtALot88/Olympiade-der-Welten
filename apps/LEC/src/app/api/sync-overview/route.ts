import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getBillbeeSyncState } from "@/lib/billbee/runner";
import { getImageSyncState } from "@/lib/images/runner";
import { getMarketSyncState } from "@/lib/market/runner";
import { getSyncStatus } from "@/lib/syncStatus";
import { mergeRun, recallRun } from "@/lib/syncMemory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stand aller Aktualisierungen auf einen Blick, fuer die Karte "Aktualisieren" in den Einstellungen. */
export async function GET() {
  const billbee = await getBillbeeSyncState(prisma);
  const images = getImageSyncState();
  const market = getMarketSyncState();
  const orders = getSyncStatus("orders");
  const products = getSyncStatus("products");
  const latestOrder = await prisma.shopOrder.findFirst({ orderBy: { placedAt: "desc" }, select: { placedAt: true } });
  return NextResponse.json({
    configured: billbee.configured,
    orders: { ...orders, latestOrderAt: latestOrder?.placedAt.toISOString() ?? null, ebayOrders: getSyncStatus("ebay-orders") },
    products,
    full: { running: billbee.running, lastFinishedAt: billbee.lastReport?.finishedAt ?? null, lastError: billbee.lastError, progress: billbee.progress ?? null },
    ebay: { running: images.running, ...mergeRun({ lastFinishedAt: images.lastReport?.finishedAt ?? null, lastError: images.lastError }, await recallRun(prisma, "ebay")) },
    market: { running: market.running, ...mergeRun({ lastFinishedAt: market.lastReport?.finishedAt || null, lastError: market.lastError }, await recallRun(prisma, "market")) },
  });
}
