import type { PrismaClient } from "@prisma/client";
import type { BasketStats } from "./overview";

/**
 * Warenkorb je Kalenderjahr aus den Verkäufen (Chris 08.12.2026: Vergleich zum aktuellen Jahr und zum Vorjahr statt fester Werte).
 * Quelle: Einzelverkäufe aus dem Billbee-Abruf (ganze Historie), je Bestellnummer zusammengefasst; Umsatz ohne Versand wie im Fenster.
 * Positionen ohne zugeordneten Artikel fehlen hier (sie haben keinen Einzelverkauf), das verschiebt den Schnitt kaum.
 */
export function basketFromSales(rows: { orderRef: string | null; qty: number; unitPrice: number }[]): BasketStats | null {
  const byOrder = new Map<string, { revenue: number; units: number }>();
  for (const r of rows) {
    if (!r.orderRef) continue;
    const o = byOrder.get(r.orderRef) ?? { revenue: 0, units: 0 };
    o.revenue += r.qty * r.unitPrice;
    o.units += r.qty;
    byOrder.set(r.orderRef, o);
  }
  const list = [...byOrder.values()];
  if (list.length === 0) return null;
  const revenue = list.reduce((s, o) => s + o.revenue, 0);
  const units = list.reduce((s, o) => s + o.units, 0);
  return { orders: list.length, avgBasket: revenue / list.length, avgItems: units / list.length, shareUnder5: list.filter((o) => o.revenue < 5).length / list.length };
}

/** Warenkorb des laufenden Jahres (bis heute) und des Vorjahres (ganzes Jahr), Berliner Kalenderjahr. */
export async function loadBasketYears(prisma: PrismaClient, now: Date = new Date()): Promise<{ year: number; current: BasketStats | null; previous: BasketStats | null }> {
  const year = Number(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric" }).format(now));
  // Jahresgrenzen in Berliner Zeit (Mitternacht MEZ = 23 Uhr UTC am Vortag).
  const start = (y: number) => new Date(Date.UTC(y - 1, 11, 31, 23, 0, 0));
  const load = (from: Date, to: Date) =>
    prisma.sale.findMany({ where: { source: "billbee-api", orderRef: { not: null }, soldAt: { gte: from, lt: to }, article: { isCard: true } }, select: { orderRef: true, qty: true, unitPrice: true } });
  const [cur, prev] = await Promise.all([load(start(year), start(year + 1)), load(start(year - 1), start(year))]);
  return { year, current: basketFromSales(cur), previous: basketFromSales(prev) };
}
