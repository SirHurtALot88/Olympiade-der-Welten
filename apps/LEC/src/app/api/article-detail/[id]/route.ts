import { RATE_START } from "@/lib/ads/step";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { cardmarketDirektPfad, cardmarketPfadSicher } from "@/lib/market/cardmarketDirekt";
import { rarityFromTitle } from "@/lib/market/rarity";
import { conditionFactor } from "@/lib/market/condition";
import { loadArtikelVerlauf } from "@/lib/ads/vergleichLoad";
import { daysToFirstSale, outOfStock, priceEffects, saleVsMarket } from "@/lib/dashboard/kennzahlen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Einkaeufe und eBay-Verkaufsberichte eines Artikels fuer das Detail-Fenster im Sortiment.
 * Nur lesend. Verkaufsdaten gibt es nur je Berichtszeitraum (von/bis), nicht je Einzelverkauf.
 */
/** Direktpfad aus dem letzten Marktabgleich (Sets ausserhalb von RA01-RA05); null, wenn keiner gespeichert ist. */
async function cmPfadAusMarktabgleich(articleId: string): Promise<string | null> {
  const mp = await prisma.marketPrice.findFirst({ where: { articleId, matchQuality: "eindeutig" }, orderBy: { fetchedAt: "desc" }, select: { raw: true, idProduct: true } }).catch(() => null);
  try {
    const j = mp?.raw ? (JSON.parse(mp.raw) as { mehrere?: string; rang?: boolean }) : null;
    if (mp?.idProduct && !j?.mehrere && !j?.rang) return `idProduct:${mp.idProduct}`;
    return mp?.raw ? cardmarketPfadSicher((JSON.parse(mp.raw) as { cmPfad?: string }).cmPfad) : null;
  } catch {
    return null;
  }
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [purchases, facts, market, sales, stockLog, priceLog, article, history, losses, allStock, allPrice, ekLog, orderItems] = await Promise.all([
    prisma.purchase.findMany({ where: { articleId: id }, orderBy: { date: "desc" }, take: 50 }),
    prisma.ebayListingFact.findMany({ where: { articleId: id }, orderBy: { reportTo: "desc" }, take: 20 }),
    prisma.marketPrice.findFirst({ where: { articleId: id, source: "cardmarket-priceguide" }, orderBy: { fetchedAt: "desc" } }),
    prisma.sale.findMany({ where: { articleId: id }, orderBy: { soldAt: "desc" }, take: 200 }),
    prisma.stockMovement.findMany({ where: { articleId: id }, orderBy: [{ at: "desc" }, { id: "desc" }], take: 40 }),
    prisma.priceChange.findMany({ where: { articleId: id }, orderBy: { at: "desc" }, take: 10 }),
    prisma.article.findUnique({ where: { id }, select: { createdAt: true, stock: true, currentEk: true, billbeeId: true, nameRaw: true, setCode: true, packQty: true } }),
    prisma.marketPriceHistory.findMany({ where: { articleId: id }, orderBy: { at: "asc" }, select: { at: true, priceAvg7: true, priceTrend: true } }),
    prisma.stockLoss.findMany({ where: { articleId: id }, orderBy: { at: "desc" }, take: 50 }),
    prisma.stockMovement.findMany({ where: { articleId: id }, orderBy: { at: "asc" }, select: { at: true, before: true, after: true } }),
    prisma.priceChange.findMany({ where: { articleId: id }, orderBy: { at: "asc" }, select: { at: true, before: true, after: true } }),
    prisma.ekChange.findMany({ where: { articleId: id }, orderBy: { at: "desc" }, take: 50, select: { at: true, before: true, after: true } }),
    // Bestellungen aus Billbee: erklären Bestandsabgänge als Verkauf, auch bevor der Verkaufsbericht sie kennt.
    prisma.shopOrderItem.findMany({ where: { articleId: id, order: { excluded: false } }, orderBy: { order: { placedAt: "desc" } }, take: 100, select: { qty: true, order: { select: { placedAt: true, ref: true } } } }),
  ]);
  const adsVerlauf = await loadArtikelVerlauf(prisma, id).catch(() => null);
  // Aktueller Anzeigensatz (neuester Eintrag, sonst Startsatz) für den Regler im Drawer.
  const adSatzEintrag = await prisma.adRate.findFirst({ where: { articleId: id }, orderBy: [{ since: "desc" }, { id: "desc" }], select: { rate: true } }).catch(() => null);
  const adSatz = adSatzEintrag?.rate ?? RATE_START;
  const now = new Date();
  const kennzahlen = article
    ? {
        saleVsMarket: saleVsMarket(sales, history, 14, { packQty: article.packQty, conditionFactor: conditionFactor(article.nameRaw) }),
        priceEffects: priceEffects(allPrice, sales, now),
        outOfStock: outOfStock(allStock, article.stock, sales, article.createdAt, now),
        firstSale: daysToFirstSale(article.createdAt, sales, now),
        historyPoints: history.length,
      }
    : null;
  const lossCost = losses.reduce((n, l) => n + l.qty * (l.unitEk ?? article?.currentEk ?? 0), 0);
  return NextResponse.json({
    billbeeId: article?.billbeeId ?? null,
    // Direktlink auf die richtige Cardmarket-Version (nur Rarity-Collection RA01-RA05, sonst null = Suche)
    cardmarketPfad: article ? (await cmPfadAusMarktabgleich(id)) ?? cardmarketDirektPfad(article.setCode, rarityFromTitle(article.nameRaw)) : null,
    kennzahlen,
    adsVerlauf,
    adSatz,
    ekLog: ekLog.map((c) => ({ at: c.at.toISOString(), before: c.before, after: c.after })),
    losses: losses.map((l) => ({ id: l.id, at: l.at.toISOString(), kind: l.kind, qty: l.qty, unitEk: l.unitEk, note: l.note })),
    lossCost,
    purchases: purchases.map((p) => ({
      id: p.id,
      date: p.date.toISOString(),
      qty: p.qty,
      unitEk: p.unitEk,
      buyShipping: p.buyShipping,
      source: p.source,
    })),
    sales: sales.map((x) => ({ soldAt: x.soldAt.toISOString(), qty: x.qty, unitPrice: x.unitPrice })),
    orderSales: orderItems.map((o) => ({ soldAt: o.order.placedAt.toISOString(), qty: o.qty, ref: o.order.ref })),
    priceLog: priceLog.map((c) => ({ at: c.at.toISOString(), before: c.before, after: c.after })),
    stockLog: stockLog.map((m) => ({ at: m.at.toISOString(), before: m.before, after: m.after, ek: m.ek })),
    reports: facts.map((f) => ({
      from: f.reportFrom.toISOString(),
      to: f.reportTo.toISOString(),
      qtySold: f.qtySold,
      revenue: f.totalRevenueGross,
      avgPrice: f.avgSellingPrice,
    })),
    market: market
      ? {
          avg1: market.priceAvg1,
          avg7: market.priceAvg7,
          avg30: market.priceAvg30,
          trend: market.priceTrend,
          low: market.priceFrom,
          fetchedAt: market.fetchedAt.toISOString(),
        }
      : null,
  });
}
