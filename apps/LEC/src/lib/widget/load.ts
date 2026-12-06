import type { PrismaClient } from "@prisma/client";
import { dayKey, periodSums, sumOrders } from "../orders/days";
import { loadOrderList } from "../orders/view";
import { loadMonthPlan } from "../orders/plan";
import { loadRadar } from "../reorder/load";
import { baueWidget, type WidgetAntwort, type WidgetInput, type WidgetPeriodInput } from "./widget";

async function teil<T>(name: string, fehler: string[], f: () => Promise<T>): Promise<T | null> {
  try {
    return await f();
  } catch {
    fehler.push(name);
    return null;
  }
}

const periode = (s: ReturnType<typeof sumOrders>): WidgetPeriodInput => ({ revenue: s.revenue, profit: s.profit, margin: s.margin, count: s.count, estimated: s.estimated });

/**
 * Lädt die Widget-Zahlen mit denselben Funktionen wie die Seiten:
 * - Umsatz, DB II, DB-II-Quote: `loadOrderList` + `sumOrders`/`periodSums` (Bestellseite /bestellungen; Woche = Kalenderwoche ab Montag, Monat ab dem 1.).
 *   „Heute“ = Bestellungen des Berliner Kalendertags, gleiche Summenfunktion wie die Tageszeile der Bestellseite.
 * - Plan: `loadMonthPlan` (gespeicherter Forecast bzw. festgeschriebenes Budget), anteilig Tag ÷ Tage im Monat, wie „Ist vs. Plan“ der Bestellseite.
 * - Renner: `loadRadar` (Einkauf): `kennzahlen.leer`, `kennzahlen.entgehtWoche`, `kennzahlen.baldLeer`, Zeilen aus `jetzt` (nach Entgang sortiert).
 * Ein fehlgeschlagener Teil wird null (und steht in `fehlerTeile`); die Antwort scheitert nie als Ganzes.
 */
export async function loadWidget(prisma: PrismaClient, now: Date = new Date()): Promise<WidgetAntwort> {
  const fehler: string[] = [];
  const [liste, plan, radar] = await Promise.all([
    teil("bestellungen", fehler, () => loadOrderList(prisma, 31, now)),
    teil("plan", fehler, () => loadMonthPlan(prisma, now)),
    teil("renner", fehler, () => loadRadar(prisma, now)),
  ]);
  const input: WidgetInput = { now, heute: null, woche: null, monat: null, plan, renner: null, fehler };
  if (liste) {
    const today = dayKey(now.toISOString());
    const sums = periodSums(liste.orders, now);
    input.heute = periode(sumOrders(liste.orders.filter((o) => dayKey(o.placedAt) === today)));
    input.woche = periode(sums.week);
    input.monat = periode(sums.month);
  }
  if (radar) {
    input.renner = {
      leer: radar.kennzahlen.leer,
      entgehtWoche: radar.kennzahlen.entgehtWoche,
      baldLeer: radar.kennzahlen.baldLeer,
      top: radar.jetzt.map((z) => ({ name: z.name, entgehtWoche: z.entgehtWoche })),
    };
  }
  return baueWidget(input);
}
