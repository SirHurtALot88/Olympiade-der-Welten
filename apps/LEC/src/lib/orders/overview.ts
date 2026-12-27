import { dayKey, last7StartKey, type DayGroup } from "./days";
import { kartenName } from "../reorder/radar";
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
export function monthSeries(days: DayGroup[], today: string, fixedPerDay: number | ((key: string) => number)): MonthDay[] {
  const fixedOf = typeof fixedPerDay === "function" ? fixedPerDay : () => fixedPerDay;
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
    out.push({ key, day: i, future, revenue, profit, gewinn: future || profit === null ? null : profit - fixedOf(key) });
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
 * Offene Aufgaben aus den Bestellungen: ein Eintrag „Einkauf“ (Nachbestellen gibt es nur im Einkauf-Radar unter /einkauf),
 * Verluste der letzten `lossDays` Tage und Bestellungen ohne EK. `einkaufCount` = Renner leer plus Renner bald leer (`loadRadar`).
 */
export function todoEntries(orders: OrderView[], today: string, einkaufCount = 0, lossDays = 7): TodoEntry[] {
  const out: TodoEntry[] = [];
  if (einkaufCount > 0) out.push({ kind: "nachbestellen", label: `Einkauf: ${einkaufCount} Renner leer oder bald leer`, note: "nachbestellen", href: "/einkauf" });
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
  /** Kartenname wie im Einkauf (`kartenName`): ohne Set-Code, Seltenheit, Zustand, Mengenvorsatz. */
  name: string;
  /** LEC-Artikel (für den Sprung zum Artikel), null bei Positionen ohne Artikel. */
  articleId: string | null;
  qty: number;
  revenue: number;
  orders: number;
}

/** Meistverkaufte Artikel der letzten 7 Tage inklusive heute: nach Stückzahl, dann Umsatz. */
export function topSellersThisWeek(orders: OrderView[], today: string, limit = 5): TopSeller[] {
  return topSellersSince(orders, last7StartKey(today), limit, "qty");
}

/** Umsatzstärkste Artikel seit dem 1. des Monats (Widget, Chris 07.12.2026: „nach Euro und pro Monat“). */
export function topSellersThisMonthByRevenue(orders: OrderView[], today: string, limit = 3): TopSeller[] {
  return topSellersSince(orders, `${today.slice(0, 7)}-01`, limit, "revenue");
}

function topSellersSince(orders: OrderView[], from: string, limit: number, by: "qty" | "revenue"): TopSeller[] {
  const map = new Map<string, TopSeller>();
  for (const o of orders) {
    if (dayKey(o.placedAt) < from) continue;
    for (const it of o.items) {
      const key = it.articleId ?? it.title;
      const code = it.title.match(/\b[A-Z0-9]{2,5}-(?:DE|EN)[A-Z]?\d{2,3}\b/i)?.[0]?.toUpperCase().replace(/-.*/, "");
      const mult = it.title.match(/^\s*(\d+)\s*x\s+/i)?.[1];
      const label = `${it.shortTitle}${code ? ` ${code}` : ""}${mult && Number(mult) > 1 ? ` (${mult}x)` : ""}`;
      const e = map.get(key) ?? { key, label, name: kartenName(it.title).replace(/^\d+\s*x\s+/i, ""), articleId: it.articleId ?? null, qty: 0, revenue: 0, orders: 0 };
      e.qty += it.qty;
      e.revenue += it.line?.revenue ?? it.unitPrice * it.qty;
      e.orders += 1;
      map.set(key, e);
    }
  }
  const list = [...map.values()];
  if (by === "revenue") return list.sort((a, b) => b.revenue - a.revenue || b.qty - a.qty || a.label.localeCompare(b.label, "de")).slice(0, limit);
  return list.sort((a, b) => b.qty - a.qty || b.revenue - a.revenue || a.label.localeCompare(b.label, "de")).slice(0, limit);
}

function shiftDay(key: string, delta: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

const eurShort = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n).toFixed(2).replace(".", ",")} €`;

export interface BasketStats {
  orders: number;
  /** Ø Warenwert je Bestellung (Umsatz ohne Versand). */
  avgBasket: number;
  /** Ø Artikel (Stück) je Bestellung. */
  avgItems: number;
  /** Anteil der Bestellungen unter 5 € Warenwert (dort frisst das Porto den Gewinn). */
  shareUnder5: number;
}

/** Warenkorb der Bestellungen im Fenster, neben Chris' Jahreswerten (Ø 13,29 €, 1,50 Artikel je Bestellung); null ohne Bestellung. */
export function basketStats(orders: OrderView[]): BasketStats | null {
  if (orders.length === 0) return null;
  const revenue = orders.reduce((s, o) => s + o.rating.revenue, 0);
  const units = orders.reduce((s, o) => s + o.rating.units, 0);
  const under = orders.filter((o) => o.rating.revenue < 5).length;
  return { orders: orders.length, avgBasket: revenue / orders.length, avgItems: units / orders.length, shareUnder5: under / orders.length };
}

/** Wochenkennzahl der Bestellungen für „Heute“: Fixgebühr und Porto fallen je Bestellung an, nicht je Karte (Review 13.12.2026). */
export interface BestellKennzahl {
  orders: number;
  /** Ø Gewinn je Bestellung über die Bestellungen mit vollständigem EK; null, wenn keine vollständig ist. */
  dbJeBestellung: number | null;
  /** Anteil der Bestellungen mit genau einem Stück. */
  anteilEinzel: number;
}

function kennzahlVon(orders: OrderView[]): BestellKennzahl | null {
  if (orders.length === 0) return null;
  const mitGewinn = orders.filter((o) => o.rating.profit !== null);
  const summe = mitGewinn.reduce((s, o) => s + (o.rating.profit ?? 0), 0);
  return {
    orders: orders.length,
    dbJeBestellung: mitGewinn.length > 0 ? summe / mitGewinn.length : null,
    anteilEinzel: orders.filter((o) => o.rating.units === 1).length / orders.length,
  };
}

/** Letzte 7 Tage (mit heute) gegen die 21 Tage davor. */
export function bestellKennzahlen(orders: OrderView[], today: string): { woche: BestellKennzahl | null; vorher: BestellKennzahl | null } {
  const ab = shiftDay(today, -6);
  const vorherAb = shiftDay(today, -27);
  const woche = orders.filter((o) => {
    const k = dayKey(o.placedAt);
    return k >= ab && k <= today;
  });
  const vorher = orders.filter((o) => {
    const k = dayKey(o.placedAt);
    return k >= vorherAb && k < ab;
  });
  return { woche: kennzahlVon(woche), vorher: kennzahlVon(vorher) };
}

/**
 * Eine Woche (7 Tage) in Nettoumsatz, Umsatz, Bestellungen und Anzeigenkosten.
 * Steuergröße seit der Regelbesteuerung (Chris, 27.12.2026): der Nettoumsatz in Euro, je mehr, desto besser. Nettoumsatz heißt in LEC
 * (Chris' Definition): was nach Umsatzsteuer, eBay-Gebühr, Anzeigen, Porto, Verpackung und Einkauf übrig bleibt, also die Summe des
 * Bestellgewinns (`rating.profit`). Der ROAS bleibt nur als Nebenzahl (bei Basis-Anzeigen ist er fast genau 100 ÷ Durchschnittssatz).
 */
export interface WochenZahlen {
  orders: number;
  /** Artikelumsatz brutto (ohne Käuferversand). */
  revenue: number;
  /** Artikelumsatz ohne Umsatzsteuer (Kleinunternehmer: gleich dem Umsatz). */
  umsatzOhneUst: number;
  /** Nettoumsatz (Steuergröße): Gewinn nach Umsatzsteuer, eBay-Gebühr, Anzeigen, Porto, Verpackung und Einkauf (Summe `rating.profit`), nur Bestellungen mit Rechnung. */
  nettoUmsatz: number;
  /** Bestellungen ohne vollständige Rechnung (fehlen im Nettoumsatz). */
  ohneRechnung: number;
  /** Anzeigenkosten laut Bestellrechnung (Satz zum Verkaufszeitpunkt). */
  adFees: number;
  /** Umsatz ÷ Anzeigenkosten; null ohne Anzeigenkosten. Nur Nebenzahl. */
  roas: number | null;
}

/** Umsatzsteuer, die auf den Artikelumsatz entfällt (die Bestellrechnung rechnet sie auf Artikel plus Käuferversand). */
const ustAufArtikel = (r: { revenue: number; shippingIncome?: number; ust?: number }): number => {
  const ust = r.ust ?? 0;
  const basis = r.revenue + (r.shippingIncome ?? 0);
  return ust > 0 && basis > 0 ? (ust * r.revenue) / basis : 0;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Letzte 7 Tage (mit heute) gegen die 7 Tage davor, für die Wochenzeile auf „Heute“ (Review 18.12.2026). */
export function wochenVergleich(orders: OrderView[], today: string): { woche: WochenZahlen; vorwoche: WochenZahlen } {
  const ab = shiftDay(today, -6);
  const vorAb = shiftDay(today, -13);
  const summe = (von: string, bis: string): WochenZahlen => {
    let n = 0;
    let revenue = 0;
    let ohneUst = 0;
    let netto = 0;
    let ohneRechnung = 0;
    let adFees = 0;
    for (const o of orders) {
      const k = dayKey(o.placedAt);
      if (k < von || k > bis) continue;
      n += 1;
      revenue += o.rating.revenue;
      ohneUst += o.rating.revenue - ustAufArtikel(o.rating);
      if (o.rating.profit === null || o.rating.profit === undefined) ohneRechnung += 1;
      else netto += o.rating.profit;
      adFees += o.rating.adFee;
    }
    return { orders: n, revenue: r2(revenue), umsatzOhneUst: r2(ohneUst), nettoUmsatz: r2(netto), ohneRechnung, adFees: r2(adFees), roas: adFees > 0 ? revenue / adFees : null };
  };
  return { woche: summe(ab, today), vorwoche: summe(vorAb, shiftDay(today, -7)) };
}
