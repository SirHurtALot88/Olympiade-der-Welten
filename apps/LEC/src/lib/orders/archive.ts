import type { PrismaClient } from "@prisma/client";
import { dayKey, sumOrders, type OrderSums } from "./days";
import { fixedCostForRange } from "./fixkosten";
import { ORDER_INCLUDE, viewOrder, type OrdersContext } from "./view";

/** Eine Monatszeile der älteren Bestellungen („Ältere laden“ ersetzt: 31 Tage einzeln, davor je Monat summiert). */
export interface MonthRow extends OrderSums {
  /** JJJJ-MM */
  month: string;
  /** Fixkosten des (angebrochenen) Monats, soweit er vor dem Fenster liegt. */
  fixed: number;
  /** Kalkulatorischer Gewinn (DB III); null ohne DB II. */
  gewinn: number | null;
  /** Erster Tag, den die Zeile abdeckt (der Monat kann am Fensteranfang angebrochen sein). */
  from: string;
  to: string;
}

/**
 * Bestellungen vor `since` (Beginn des Berliner Fensters), je Monat summiert, neueste zuerst. Dieselbe Rechnung wie die Tagesliste
 * (`viewOrder`, `sumOrders`, Fixkosten je Tag mit Netto-Abos ab 2027), nur ohne die Einzelbestellungen auszuliefern.
 */
export async function loadMonthRows(prisma: PrismaClient, ctx: OrdersContext, since: Date, now: Date = new Date()): Promise<MonthRow[]> {
  const rows = await prisma.shopOrder.findMany({ where: { placedAt: { lt: since } }, orderBy: { placedAt: "desc" }, include: ORDER_INCLUDE });
  const by = new Map<string, ReturnType<typeof viewOrder>[]>();
  for (const r of rows) {
    const m = dayKey(r.placedAt.toISOString()).slice(0, 7);
    const list = by.get(m) ?? [];
    list.push(viewOrder(r, ctx, now));
    by.set(m, list);
  }
  const windowStart = dayKey(since.toISOString());
  return [...by.entries()].map(([month, list]) => {
    const s = sumOrders(list);
    const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
    const from = `${month}-01`;
    const lastKey = `${month}-${String(last).padStart(2, "0")}`;
    const dayBeforeWindow = new Date(Date.parse(`${windowStart}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const to = lastKey < dayBeforeWindow ? lastKey : dayBeforeWindow;
    const fixed = fixedCostForRange(from, to, ctx.settings);
    return { ...s, month, from, to, fixed, gewinn: s.profit !== null ? s.profit - fixed : null };
  });
}
