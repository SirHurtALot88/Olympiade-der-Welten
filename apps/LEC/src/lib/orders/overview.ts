import { dayKey, weekStartKey, type DayGroup } from "./days";
import type { OrderView } from "./view";

/**
 * Seitenblöcke der Bestellungen am Desktop (Chris, 05.12.2026, Entwurf „Bestellungen Desktop/4K“):
 * Monatsverlauf, „Zu tun aus den Bestellungen“ und „Meistverkauft diese Woche“. Reine Rechnung, keine Datenbank.
 */

export interface MonthDay {
  /** JJJJ-MM-TT */
  key: string;
  day: number;
  /** Tag liegt nach heute (noch keine Zahlen). */
  future: boolean;
  revenue: number;
  /** Deckungsbeitrag (DB II) der Bestellungen mit EK, null ohne. */
  profit: number | null;
  /** Kalkulatorischer Gewinn = DB II − Fixkosten des Tages; null ohne DB II (ein Tag ohne Bestellung hat −Fixkosten). */
  gewinn: number | null;
}

/** Jeder Kalendertag des laufenden Monats mit Umsatz, DB II und kalk. Gewinn (Fixkosten je Tag abgezogen). */
export function monthSeries(days: DayGroup[], today: string, fixedPerDay: number): MonthDay[] {
  const ym = today.slice(0, 7);
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7));
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const by = new Map(days.filter((d) => d.key.startsWith(ym)).map((d) => [d.key, d]));
  const out: MonthDay[] = [];
  for (let i = 1; i <= n; i++) {
    const key = `${ym}-${String(i).padStart(2, "0")}`;
    const future = key > today;
    const d = by.get(key);
    const revenue = d?.revenue ?? 0;
    const profit = d ? d.profit : future ? null : 0;
    out.push({ key, day: i, future, revenue, profit, gewinn: future || profit === null ? null : profit - fixedPerDay });
  }
  return out;
}

export interface TodoEntry {
  kind: "nachbestellen" | "verlust" | "ek";
  label: string;
  note: string;
  href: string;
}

/**
 * Offene Aufgaben aus den Bestellungen: Artikel mit Urteil „Nachbestellen“ (je Artikel einmal, neueste Bestellung),
 * Verluste der letzten `lossDays` Tage und Bestellungen ohne EK. Urteil und Bestand sind von heute, ein erledigtes
 * Nachbestellen („gerade nachbestellt“) fällt also von selbst heraus.
 */
export function todoEntries(orders: OrderView[], today: string, lossDays = 7): TodoEntry[] {
  const out: TodoEntry[] = [];
  const seen = new Set<string>();
  for (const o of orders) {
    for (const it of o.items) {
      if (it.verdict?.answer !== "ja") continue;
      const k = it.articleId ?? it.title;
      if (seen.has(k)) continue;
      seen.add(k);
      const code = it.title.match(/\b[A-Z0-9]{2,5}-(?:DE|EN)[A-Z]?\d{2,3}\b/i)?.[0]?.toUpperCase().replace(/-.*/, "");
      const stock = it.stock === null ? "" : it.stock <= 0 ? " · 0 im Lager" : it.stock === 1 ? " · letztes Stück" : ` · noch ${it.stock}`;
      out.push({ kind: "nachbestellen", label: `${it.shortTitle}${code ? ` ${code}` : ""}`, note: `nachbestellen${stock}`, href: `/bestellungen/${o.id}` });
    }
  }
  const lossFrom = shiftDay(today, -(lossDays - 1));
  for (const o of orders) {
    if (!o.rating.loss || dayKey(o.placedAt) < lossFrom) continue;
    const name = o.items.length === 1 ? o.items[0].shortTitle : `${o.items.length} Artikel`;
    out.push({ kind: "verlust", label: name, note: `Preis prüfen · ${o.rating.profit !== null ? eurShort(o.rating.profit) : "Verlust"}`, href: `/bestellungen/${o.id}` });
  }
  const open = orders.filter((o) => !o.rating.complete);
  if (open.length > 0) {
    out.push({ kind: "ek", label: `${open.length} ${open.length === 1 ? "Bestellung" : "Bestellungen"} ohne EK`, note: "EK eintragen", href: `/bestellungen/${open[0].id}` });
  }
  return out;
}

export interface TopSeller {
  key: string;
  label: string;
  qty: number;
  revenue: number;
  orders: number;
}

/** Meistverkaufte Artikel seit Montag dieser Woche: nach Stückzahl, dann Umsatz. */
export function topSellersThisWeek(orders: OrderView[], today: string, limit = 5): TopSeller[] {
  const from = weekStartKey(today);
  const map = new Map<string, TopSeller>();
  for (const o of orders) {
    if (dayKey(o.placedAt) < from) continue;
    for (const it of o.items) {
      const key = it.articleId ?? it.title;
      const code = it.title.match(/\b[A-Z0-9]{2,5}-(?:DE|EN)[A-Z]?\d{2,3}\b/i)?.[0]?.toUpperCase().replace(/-.*/, "");
      const mult = it.title.match(/^\s*(\d+)\s*x\s+/i)?.[1];
      const label = `${it.shortTitle}${code ? ` ${code}` : ""}${mult && Number(mult) > 1 ? ` (${mult}x)` : ""}`;
      const e = map.get(key) ?? { key, label, qty: 0, revenue: 0, orders: 0 };
      e.qty += it.qty;
      e.revenue += it.line?.revenue ?? it.unitPrice * it.qty;
      e.orders += 1;
      map.set(key, e);
    }
  }
  return [...map.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue || a.label.localeCompare(b.label, "de")).slice(0, limit);
}

function shiftDay(key: string, delta: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

const eurShort = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(2).replace(".", ",")} €`;
