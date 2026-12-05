import type { OrderView } from "./view";

/** Eine Zeile je Kalendertag (Berliner Zeit) mit Summen der Bestellungen dieses Tages. */
export interface DayGroup {
  /** YYYY-MM-DD in Berliner Zeit. */
  key: string;
  orders: OrderView[];
  count: number;
  /** Artikelumsatz (ohne Versand, den der Käufer zahlt) – dieselbe Basis wie die Marge je Bestellung. */
  revenue: number;
  /** Rohertrag (DB I) der Bestellungen mit EK. */
  gross: number | null;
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

/** Summen einer Menge von Bestellungen (Tag, Woche, Monat): Gewinn und Marge nur ueber Bestellungen mit Gewinn. */
export interface OrderSums {
  count: number;
  revenue: number;
  /** Rohertrag (DB I): Umsatz minus Einkauf, nur Bestellungen mit EK. */
  gross: number | null;
  profit: number | null;
  margin: number | null;
  estimated: boolean;
  open: number;
}

export function sumOrders(list: OrderView[]): OrderSums {
  let revenue = 0;
  let profit = 0;
  let gross = 0;
  let profitRevenue = 0;
  let withProfit = 0;
  let estimated = false;
  let open = 0;
  for (const o of list) {
    // Umsatz wie bei eBay und in der EÜR: inklusive Versand, den der Käufer zahlt (Chris, 03.12.2026: 88,92 € statt 82,43 €).
    const total = o.rating.revenue + (o.rating.shippingIncome ?? 0);
    revenue += total;
    if (o.rating.profit === null) open++;
    else {
      profit += o.rating.profit;
      gross += total - o.rating.ek;
      profitRevenue += total;
      withProfit++;
      if (o.rating.ekEstimated) estimated = true;
    }
  }
  return { count: list.length, revenue: r2(revenue), gross: withProfit > 0 ? r2(gross) : null, profit: withProfit > 0 ? r2(profit) : null, margin: withProfit > 0 && profitRevenue > 0 ? profit / profitRevenue : null, estimated, open };
}

/** Gruppiert nach Tag, neueste zuerst (die Reihenfolge der Eingabe bleibt je Tag erhalten). */
export function groupByDay(orders: OrderView[]): DayGroup[] {
  const map = new Map<string, OrderView[]>();
  for (const o of orders) {
    const k = dayKey(o.placedAt);
    map.set(k, [...(map.get(k) ?? []), o]);
  }
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([key, list]) => ({ key, orders: list, ...sumOrders(list) }));
}

/** Montag der Woche (Berliner Kalendertag) zu einem Tagesschluessel YYYY-MM-DD. */
export function weekStartKey(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Summen dieser Woche (Montag bis jetzt) und dieses Monats (Berliner Zeit). Die Eingabe muss mindestens bis zum Monatsanfang reichen. */
/** Summen dieser Woche und dieses Monats; `days` = angebrochene Kalendertage bis heute (für den Schnitt je Tag). */
export function periodSums(orders: OrderView[], now: Date = new Date()): { week: OrderSums & { days: number }; month: OrderSums & { days: number } } {
  const today = dayKey(now.toISOString());
  const wk = weekStartKey(today);
  const month = today.slice(0, 7);
  const daysBetween = (from: string) => Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1;
  return {
    week: { ...sumOrders(orders.filter((o) => dayKey(o.placedAt) >= wk)), days: daysBetween(wk) },
    month: { ...sumOrders(orders.filter((o) => dayKey(o.placedAt).startsWith(month))), days: daysBetween(`${month}-01`) },
  };
}

/** Beginn des Berliner Kalendertags (00:00 Ortszeit) als Zeitpunkt. */
export function startOfBerlinDay(key: string): Date {
  for (const off of ["+01:00", "+02:00"]) {
    const t = new Date(`${key}T00:00:00${off}`);
    if (dayKey(t.toISOString()) === key && dayKey(new Date(t.getTime() - 1).toISOString()) !== key) return t;
  }
  return new Date(`${key}T00:00:00+01:00`);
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
