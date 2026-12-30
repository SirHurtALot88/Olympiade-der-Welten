import type { PrismaClient } from "@prisma/client";
import { sendPushToAll, type PushMessage } from "../push/send";
import { pushBildPfad } from "../push/bild";
import { eur, loadOrdersContext, viewOrder } from "./view";

/** Aeltere Bestellungen als diese Stunden werden nicht mehr aufs Handy gemeldet (nur als gemeldet markiert). */
export const NOTIFY_MAX_AGE_HOURS = 36;
/** Mehr neue Bestellungen auf einmal werden zu einer Sammelmeldung. */
const MAX_SINGLE = 4;

const STAR = "★";

/** Bild des ersten Artikels der Bestellung (mit Bilddatei), sonst keins. */
function bildFuer(o: ReturnType<typeof viewOrder>): string | null {
  const it = o.items.find((i) => i.articleId && i.hasImage);
  return it?.articleId ? pushBildPfad(it.articleId, it.imageVersion) : null;
}

function messageFor(o: ReturnType<typeof viewOrder>): PushMessage {
  const r = o.rating;
  const stars = r.stars !== null ? ` ${STAR.repeat(r.stars)}` : "";
  const profit = r.profit !== null ? `${r.ekEstimated ? "ca. " : ""}Gewinn ${eur(r.profit)}` : "Gewinn offen (EK fehlt)";
  return {
    title: `Neue Bestellung · ${eur(r.revenue + r.shippingIncome)}${stars}`,
    body: `${r.units} ${r.units === 1 ? "Artikel" : "Artikel"} · ${profit}${r.loss ? " · Verlust" : ""}\n${o.todo.text}`,
    url: `/bestellungen/${o.id}`,
    tag: `order-${o.id}`,
    image: bildFuer(o) ?? undefined,
  };
}

/**
 * Meldet neue Bestellungen (notifiedAt leer) aufs Handy und markiert sie als gemeldet. Zu alte Bestellungen werden nur markiert.
 * Jede Bestellung wird hoechstens einmal gemeldet, auch wenn zwei Laeufe gleichzeitig ankommen (Markierung zuerst, dann senden).
 */
export async function notifyNewOrders(prisma: PrismaClient, now: Date = new Date(), send?: Parameters<typeof sendPushToAll>[2]): Promise<{ notified: number; skippedOld: number }> {
  const cutoff = new Date(now.getTime() - NOTIFY_MAX_AGE_HOURS * 3_600_000);
  const pending = await prisma.shopOrder.findMany({
    where: { notifiedAt: null },
    orderBy: { placedAt: "asc" },
    include: { items: { include: { article: { select: { currentEk: true, stock: true, imageFile: true, imageGuid: true } } } } },
  });
  if (pending.length === 0) return { notified: 0, skippedOld: 0 };
  // Zuerst markieren: wer die Zeile gewinnt, meldet.
  const claimed = [];
  for (const o of pending) {
    const res = await prisma.shopOrder.updateMany({ where: { id: o.id, notifiedAt: null }, data: { notifiedAt: now } });
    if (res.count === 1) claimed.push(o);
  }
  const fresh = claimed.filter((o) => o.placedAt >= cutoff);
  const skippedOld = claimed.length - fresh.length;
  if (fresh.length === 0) return { notified: 0, skippedOld };
  const ctx = await loadOrdersContext(prisma);
  const views = fresh.map((o) => viewOrder(o, ctx));
  if (views.length <= MAX_SINGLE) {
    for (const v of views) await sendPushToAll(prisma, messageFor(v), send);
  } else {
    const revenue = views.reduce((s, v) => s + v.rating.revenue + v.rating.shippingIncome, 0);
    await sendPushToAll(prisma, { title: `${views.length} neue Bestellungen · ${eur(revenue)}`, body: "Tippen für die Liste", url: "/bestellungen", tag: "orders-batch" }, send);
  }
  return { notified: views.length, skippedOld };
}
