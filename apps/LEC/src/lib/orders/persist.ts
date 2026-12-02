import type { PrismaClient } from "@prisma/client";
import { matchSaleBySetCode, type OrderMeta, type SaleRow } from "../billbee/map";
import { rarityFromTitle } from "../market/rarity";

/** Ein Verkauf, dem ein Artikel zugeordnet ist (oder nicht: articleId null). */
export interface ResolvedSale {
  articleId: string | null;
  nameRaw: string;
  soldAt: Date;
  qty: number;
  unitPrice: number;
  orderRef: string | null;
}

/**
 * Ordnet Verkaufszeilen einem Artikel zu: zuerst ueber den normalisierten Namen, bei einem ausgelaufenen oder fehlenden Namen ueber den
 * Set-Code (eindeutig, sonst keine Zuordnung). Gemeinsame Quelle fuer den vollen und den kompakten Billbee-Abruf.
 */
export async function resolveSalesToArticles(prisma: PrismaClient, sales: SaleRow[]): Promise<{ rows: ResolvedSale[]; matchedBySetCode: number }> {
  const articleRows = await prisma.article.findMany({ select: { id: true, nameNormalized: true, nameRaw: true, setCode: true, active: true } });
  const idByName = new Map(articleRows.map((a) => [a.nameNormalized, a.id]));
  const activeById = new Map(articleRows.map((a) => [a.id, a.active]));
  const activeRows = articleRows.filter((a) => a.active);
  let matchedBySetCode = 0;
  const rows = sales.map((r): ResolvedSale => {
    let articleId = idByName.get(r.nameNormalized) ?? null;
    // Der Name der Bestellposition ergibt einen eigenen (ausgelaufenen) Artikel, obwohl es zur selben Karte einen aktiven Artikel gibt:
    // der Verkauf gehoert zum aktiven Artikel.
    if (!articleId || activeById.get(articleId) === false) {
      const viaCode = matchSaleBySetCode(r.nameRaw, activeRows, rarityFromTitle);
      if (viaCode && viaCode !== articleId) {
        articleId = viaCode;
        matchedBySetCode++;
      }
    }
    return { articleId, nameRaw: r.nameRaw, soldAt: r.soldAt, qty: r.qty, unitPrice: r.unitPrice, orderRef: r.orderRef };
  });
  return { rows, matchedBySetCode };
}

/** So weit zurueck werden Bestellungen als Bestellseiten gespeichert (aeltere zaehlen nur in den Verkaufszahlen). */
export const ORDER_KEEP_DAYS = 400;

export interface PersistOrdersResult {
  /** Bestellungen, die es vorher nicht gab (Bestellnummer). */
  newRefs: string[];
  updated: number;
  removed: number;
}

/**
 * Speichert Bestellungen samt Positionen. `markNotified` = Altbestand (zum Beispiel beim ersten vollen Abruf): gilt sofort als gemeldet,
 * damit nicht alte Bestellungen aufs Handy kommen. `cancelledRefs` werden entfernt (nachtraeglich storniert).
 */
export async function persistShopOrders(
  prisma: PrismaClient,
  sales: ResolvedSale[],
  opts: { markNotified: boolean; cancelledRefs?: string[]; now?: Date; meta?: Map<string, OrderMeta> } = { markNotified: false }
): Promise<PersistOrdersResult> {
  const now = opts.now ?? new Date();
  const cutoff = new Date(now.getTime() - ORDER_KEEP_DAYS * 86_400_000);
  const byRef = new Map<string, ResolvedSale[]>();
  for (const s of sales) {
    if (!s.orderRef || s.soldAt < cutoff) continue;
    const list = byRef.get(s.orderRef) ?? [];
    list.push(s);
    byRef.set(s.orderRef, list);
  }
  const existing = new Set((await prisma.shopOrder.findMany({ where: { ref: { in: [...byRef.keys()] } }, select: { ref: true } })).map((o) => o.ref));
  // EK zum Verkaufszeitpunkt: beim ersten Speichern aus dem Artikel, danach nie mehr ueberschreiben.
  const articleIds = [...new Set([...byRef.values()].flatMap((l) => l.map((x) => x.articleId).filter((a): a is string => !!a)))];
  const ekByArticle = new Map((await prisma.article.findMany({ where: { id: { in: articleIds } }, select: { id: true, currentEk: true } })).map((a) => [a.id, a.currentEk != null && a.currentEk > 0 ? a.currentEk : null]));
  const newRefs: string[] = [];
  let updated = 0;
  for (const [ref, lines] of byRef) {
    const placedAt = new Date(Math.min(...lines.map((l) => l.soldAt.getTime())));
    const frozen = new Map<string, number>();
    if (existing.has(ref)) {
      const old = await prisma.shopOrderItem.findMany({ where: { order: { ref }, ekAtSale: { not: null } }, select: { title: true, ekAtSale: true } });
      for (const o of old) if (!frozen.has(o.title)) frozen.set(o.title, o.ekAtSale as number);
    }
    const items = lines.map((l) => ({ articleId: l.articleId, title: l.nameRaw, qty: l.qty, unitPrice: l.unitPrice, ekAtSale: frozen.get(l.nameRaw) ?? (l.articleId ? ekByArticle.get(l.articleId) ?? null : null) }));
    const m = opts.meta?.get(ref);
    const extra = m ? { country: m.country, shippingPaid: m.shippingPaid } : {};
    if (existing.has(ref)) {
      const o = await prisma.shopOrder.update({ where: { ref }, data: { placedAt, ...extra }, select: { id: true } });
      await prisma.shopOrderItem.deleteMany({ where: { orderId: o.id } });
      await prisma.shopOrderItem.createMany({ data: items.map((i) => ({ ...i, orderId: o.id })) });
      updated++;
    } else {
      await prisma.shopOrder.create({ data: { ref, placedAt, ...extra, notifiedAt: opts.markNotified ? now : null, items: { create: items } } });
      newRefs.push(ref);
    }
  }
  let removed = 0;
  if (opts.cancelledRefs && opts.cancelledRefs.length > 0) {
    removed = (await prisma.shopOrder.deleteMany({ where: { ref: { in: opts.cancelledRefs } } })).count;
  }
  return { newRefs, updated, removed };
}

/**
 * Bestandsaenderung eines Artikels festhalten (Protokoll) und "gerade nachbestellt" zuruecksetzen, sobald der Bestand steigt.
 * Gemeinsam fuer den vollen Abruf und den kompakten Bestandsabruf.
 */
export async function applyStockChange(prisma: PrismaClient, articleId: string, before: number, after: number, hadApiRun = true): Promise<void> {
  if (before === after) return;
  if (hadApiRun) await prisma.stockMovement.create({ data: { articleId, before, after } });
  await prisma.article.update({ where: { id: articleId }, data: { stock: after, ...(after > before ? { reorderedAt: null, reorderedQty: null } : {}) } });
}
