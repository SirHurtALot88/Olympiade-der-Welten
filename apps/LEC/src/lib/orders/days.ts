import type { OrderView } from "./view";

/** Eine Zeile je Kalendertag (Berliner Zeit) mit Summen der Bestellungen dieses Tages. */
export interface DayGroup {
  /** YYYY-MM-DD in Berliner Zeit. */
  key: string;
  orders: OrderView[];
  count: number;
  /** Artikelumsatz (ohne Versand, den der Käufer zahlt) – dieselbe Basis wie die Marge je Bestellung. */
  revenue: number;
  /** Summe der Gewinne aller Bestellungen mit Gewinn; null, wenn keine einen hat. */
  profit: number | null;
  /** Gewinn / Umsatz der Bestellungen mit Gewinn; null ohne Umsatz. */
  margin: number | null;
  /** Mindestens ein Gewinn ist mit geschätztem EK gerechnet. */
  estimated: boolean;
  /** Bestellungen ohne Gewinn (EK fehlt, kein Marktwert): fehlen in Gewinn und Marge. */
  open: number;
}

const berlinDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });

export const dayKey = (iso: string): string => berlinDay.format(new Date(iso));

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Gruppiert nach Tag, neueste zuerst (die Reihenfolge der Eingabe bleibt je Tag erhalten). */
export function groupByDay(orders: OrderView[]): DayGroup[] {
  const map = new Map<string, OrderView[]>();
  for (const o of orders) {
    const k = dayKey(o.placedAt);
    map.set(k, [...(map.get(k) ?? []), o]);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, list]) => {
      let revenue = 0;
      let profit = 0;
      let profitRevenue = 0;
      let withProfit = 0;
      let estimated = false;
      let open = 0;
      for (const o of list) {
        revenue += o.rating.revenue;
        if (o.rating.profit === null) open++;
        else {
          profit += o.rating.profit;
          profitRevenue += o.rating.revenue;
          withProfit++;
          if (o.rating.ekEstimated) estimated = true;
        }
      }
      return {
        key,
        orders: list,
        count: list.length,
        revenue: r2(revenue),
        profit: withProfit > 0 ? r2(profit) : null,
        margin: withProfit > 0 && profitRevenue > 0 ? profit / profitRevenue : null,
        estimated,
        open,
      };
    });
}

/** "Heute", "Gestern" oder "Sa., 28.11." */
export function dayLabel(key: string, now: Date = new Date()): string {
  const today = dayKey(now.toISOString());
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000).toISOString());
  if (key === today) return "Heute";
  if (key === yesterday) return "Gestern";
  const d = new Date(`${key}T12:00:00Z`);
  return new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(d);
}
