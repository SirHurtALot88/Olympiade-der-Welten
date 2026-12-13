import type { PrismaClient } from "@prisma/client";
import { dayKey, startOfBerlinDay } from "../orders/days";
import { loadMonthRows } from "../orders/archive";
import { loadOrdersContext } from "../orders/view";
import { loadTaxOrders } from "../tax/load";

/**
 * Rechnet alle abgeschlossenen Monate (Bestellungen) und Quartale (Steuer) und legt sie im Zwischenspeicher ab (`abschluss.ts`).
 * `neu` = alles frisch rechnen (Nachtlauf, damit nichts älter als einen Tag ist), sonst nur Fehlendes ergänzen (Vorwärmen nach dem Start).
 */
export async function abschlussLauf(prisma: PrismaClient, opts: { neu: boolean; jetzt?: Date } = { neu: false }): Promise<{ monate: number; steuerJahre: number }> {
  const jetzt = opts.jetzt ?? new Date();
  const erste = await prisma.shopOrder.findFirst({ orderBy: { placedAt: "asc" }, select: { placedAt: true } });
  if (!erste) return { monate: 0, steuerJahre: 0 };
  const ctx = await loadOrdersContext(prisma);
  const since = startOfBerlinDay(dayKey(new Date(jetzt.getTime() - 31 * 86_400_000).toISOString()));
  const monate = await loadMonthRows(prisma, ctx, since, jetzt, { neu: opts.neu });
  const heute = dayKey(jetzt.toISOString());
  const von = Number(dayKey(erste.placedAt.toISOString()).slice(0, 4));
  const bis = Number(heute.slice(0, 4));
  for (let y = von; y <= bis; y++) await loadTaxOrders(prisma, `${y}-01-01`, `${y}-12-31`, { heute, neu: opts.neu });
  return { monate: monate.length, steuerJahre: bis - von + 1 };
}
