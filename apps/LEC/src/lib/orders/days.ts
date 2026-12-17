import type { OrderView } from "./view";

/** Eine Zeile je Kalendertag (Berliner Zeit) mit Summen der Bestellungen dieses Tages. */
export interface DayGroup {
  /** YYYY-MM-DD in Berliner Zeit. */
  key: string;
  orders: OrderView[];
  count: number;
  /** Umsatz inklusive Versand, den der Käufer zahlt (wie bei eBay und in der EÜR; ab 2027 brutto mit Umsatzsteuer). */
  revenue: number;
  /** Umsatzsteuer im Umsatz (ab 2027, vorher 0). */
  ust: number;
  /** Rohertrag (DB I) der Bestellungen mit EK, ab 2027 nach Umsatzsteuer (wie das Detail). */
  gross: number | null;
  /** Summe der Gewinne aller Bestellungen mit Gewinn; null, wenn keine einen hat. */
  profit: number | null;
  /** Gewinn / Nettoumsatz der Bestellungen mit Gewinn; null ohne Umsatz. */
  margin: number | null;
  /** Umsatz der Bestellungen mit Gewinn nach Umsatzsteuer: der EINE Nenner aller Quoten (DB I, DB II, DB III). */
  profitRevenue: number;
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
  /** Umsatzsteuer im Umsatz (ab 2027, vorher 0). */
  ust: number;
  /** Rohertrag (DB I): Umsatz minus Umsatzsteuer (ab 2027) minus Einkauf, nur Bestellungen mit EK; dieselbe Rechnung wie das Detail. */
  gross: number | null;
  profit: number | null;
  margin: number | null;
  /** Umsatz der Bestellungen mit Gewinn nach Umsatzsteuer (Nenner aller Quoten, R6/R7). */
  profitRevenue: number;
  estimated: boolean;
  open: number;
}

export function sumOrders(list: OrderView[]): OrderSums {
  let revenue = 0;
  let ust = 0;
  let profit = 0;
  let gross = 0;
  let profitRevenue = 0;
  let withProfit = 0;
  let estimated = false;
  let open = 0;
  for (const o of list) {
    // Umsatz wie bei eBay und in der EÜR: inklusive Versand, den der Käufer zahlt (Chris, 03.12.2026: 88,92 € statt 82,43 €).
    const total = o.rating.revenue + (o.rating.shippingIncome ?? 0);
    // Ab 01.01.2027 steckt in diesem Betrag Umsatzsteuer: Rohertrag und alle Quoten rechnen mit dem Betrag NACH Umsatzsteuer, damit Liste, Detail und
    // DB II (schon nach Umsatzsteuer) auf derselben Basis stehen (R6/R7). Bis Ende 2026 ist die Umsatzsteuer 0.
    const net = total - (o.rating.ust ?? 0);
    revenue += total;
    ust += o.rating.ust ?? 0;
    if (o.rating.profit === null) open++;
    else {
      profit += o.rating.profit;
      gross += net - o.rating.ek;
      profitRevenue += net;
      withProfit++;
      if (o.rating.ekEstimated) estimated = true;
    }
  }
  return { count: list.length, revenue: r2(revenue), ust: r2(ust), gross: withProfit > 0 ? r2(gross) : null, profit: withProfit > 0 ? r2(profit) : null, margin: withProfit > 0 && profitRevenue > 0 ? profit / profitRevenue : null, profitRevenue: r2(profitRevenue), estimated, open };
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

/** Erster Tag der „letzten 7 Tage inklusive heute“ (wie eBay): heute minus 6 Tage. */
export function last7StartKey(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 6);
  return d.toISOString().slice(0, 10);
}

/** Summen der letzten 7 Tage inklusive heute (Chris, 17.12.2026, wie eBay; früher Kalenderwoche ab Montag) und dieses Monats (Berliner Zeit); `days` = angebrochene Kalendertage bis heute (für den Schnitt je Tag), `from` = erster Tag. Die Eingabe muss mindestens bis zum Monatsanfang reichen. */
export function periodSums(orders: OrderView[], now: Date = new Date()): { week: OrderSums & { days: number; from: string }; month: OrderSums & { days: number; from: string } } {
  const today = dayKey(now.toISOString());
  const wk = last7StartKey(today);
  const month = today.slice(0, 7);
  const daysBetween = (from: string) => Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1;
  return {
    week: { ...sumOrders(orders.filter((o) => dayKey(o.placedAt) >= wk)), days: daysBetween(wk), from: wk },
    month: { ...sumOrders(orders.filter((o) => dayKey(o.placedAt).startsWith(month))), days: daysBetween(`${month}-01`), from: `${month}-01` },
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
