import type { PrismaClient } from "@prisma/client";
import { loadActiveCostSettings } from "../dashboard/queries";
import { computeShopVolume, type ShopVolume } from "../pricing/costEngine";
import { loadAdRate, loadEbayPromo } from "./ebayPromo";
import { rateOrder, type EbayPromo, type OrderRating } from "./rating";

export interface OrderItemView {
  articleId: string | null;
  title: string;
  qty: number;
  unitPrice: number;
  ek: number | null;
  marginPct: number | null;
  stock: number | null;
  /** Der Artikel hat ein Bild (Adresse: /api/article-image/<id>). */
  hasImage: boolean;
}

export interface OrderView {
  id: string;
  ref: string;
  placedAt: string;
  items: OrderItemView[];
  rating: OrderRating;
}

export interface OrdersContext {
  shop: ShopVolume | null;
  promo: EbayPromo | null;
  /** Anzeigengebuehr (netto) als Satz auf den Verkaufspreis. */
  adRate: number;
  settings: Awaited<ReturnType<typeof loadActiveCostSettings>>;
}

export async function loadOrdersContext(prisma: PrismaClient): Promise<OrdersContext> {
  const settings = await loadActiveCostSettings(prisma);
  const windows = await prisma.saleWindow.findMany({ where: { window: "365" }, select: { qty: true, avgPrice: true } });
  const volume = computeShopVolume(windows, settings);
  return { shop: volume.units365d > 0 ? volume : null, promo: await loadEbayPromo(prisma), adRate: await loadAdRate(prisma), settings };
}

type OrderRow = {
  id: string;
  ref: string;
  placedAt: Date;
  items: { articleId: string | null; title: string; qty: number; unitPrice: number; article: { currentEk: number | null; stock: number; imageFile: string | null } | null }[];
};

export function viewOrder(o: OrderRow, ctx: OrdersContext): OrderView {
  const items: OrderItemView[] = o.items.map((i) => {
    const ek = i.article?.currentEk != null && i.article.currentEk > 0 ? i.article.currentEk : null;
    return { articleId: i.articleId, title: i.title, qty: i.qty, unitPrice: i.unitPrice, ek, marginPct: ek !== null && i.unitPrice > 0 ? (i.unitPrice - ek) / i.unitPrice : null, stock: i.article?.stock ?? null, hasImage: !!i.article?.imageFile };
  });
  const rating = rateOrder({ items: items.map((i) => ({ qty: i.qty, unitPrice: i.unitPrice, ek: i.ek })), settings: ctx.settings, shop: ctx.shop, placedAt: o.placedAt, promo: ctx.promo, adRate: ctx.adRate });
  return { id: o.id, ref: o.ref, placedAt: o.placedAt.toISOString(), items, rating };
}

const INCLUDE = { items: { include: { article: { select: { currentEk: true, stock: true, imageFile: true } } } } } as const;

export async function loadOrderList(prisma: PrismaClient, limit = 120): Promise<{ orders: OrderView[]; ctx: OrdersContext }> {
  const ctx = await loadOrdersContext(prisma);
  const rows = await prisma.shopOrder.findMany({ orderBy: { placedAt: "desc" }, take: limit, include: INCLUDE });
  return { orders: rows.map((r) => viewOrder(r, ctx)), ctx };
}

export async function loadOrder(prisma: PrismaClient, id: string): Promise<{ order: OrderView; ctx: OrdersContext } | null> {
  const row = await prisma.shopOrder.findUnique({ where: { id }, include: INCLUDE });
  if (!row) return null;
  const ctx = await loadOrdersContext(prisma);
  return { order: viewOrder(row, ctx), ctx };
}

/** Betrag mit Cent und Euro-Zeichen ("6,99 €"), fuer die Bestellseiten. */
export const eur = (n: number): string => `${n.toFixed(2).replace(".", ",")} €`;
/** Prozent ohne Nachkomma ("70 %"). */
export const pct = (v: number): string => `${Math.round(v * 100)} %`;
