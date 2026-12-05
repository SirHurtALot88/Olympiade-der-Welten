import type { ArticleAggregate, SortimentRow } from "../dashboard/viewModel";
import { capitalByGroup, ekOrMarketOf, type CapitalRowInput } from "../dashboard/kennzahlen";
import type { EinkaufSchnitt } from "../forecast/ampel";

/**
 * Kapital & Tempo (COCKPIT_V2_KONZEPT §4 Modul 12): Was liegt im Regal, wie schnell kommt Neues rein. Bei der EUeR ist Ware sofort Aufwand --
 * deshalb ist der Einkauf der Gewinnhebel, nicht die Marge je Karte. Das Verkaufstempo zeigt die Karte „Tempo“, nicht diese hier.
 */

/** Einkaufsfakten aus der Purchase-Tabelle (Billbee-Abgleich, erst seit dem 21.11.2026 gefuellt). */
export interface PurchaseFacts {
  /** Summe Einkaeufe (qty × unitEk + buyShipping) der letzten 90 Tage; null = keine Daten. */
  spentLast90d: number | null;
  /** Tage, die diese Summe wirklich abdeckt (frueheste Erfassung bis heute, hoechstens 90); null = keine Daten. */
  coverageDays: number | null;
  /** Fruehester erfasster Einkauf. */
  firstDate: Date | null;
  /** Anzahl Purchase-Datensaetze insgesamt. */
  recordCount: number;
}

export const NO_PURCHASES: PurchaseFacts = { spentLast90d: null, coverageDays: null, firstDate: null, recordCount: 0 };
/** Kuerzer erfasst als sieben Tage ergibt keine belastbare Monatsrate. */
export const MIN_COVERAGE_DAYS = 7;
const DAY = 24 * 3600 * 1000;
/** Mittlere Monatslaenge in Tagen. */
const DAYS_PER_MONTH = 30.4;

export interface PurchaseRowInput {
  date: Date;
  qty: number;
  unitEk: number;
  buyShipping: number;
}

/**
 * Einkaufsfakten aus den Rohzeilen. Das Fenster ist 90 Tage, reicht die Erfassung aber nicht so weit zurueck (Purchase wird seit dem 21.11.2026
 * gefuellt), zaehlt nur der erfasste Zeitraum (Review F5): 14 Tage mit 400 € Einkauf sind 400 ÷ 14 × 30,4 = 869 € je Monat, nicht 400 ÷ 3 = 133 €.
 */
export function purchaseFacts(rows: PurchaseRowInput[], now: Date): PurchaseFacts {
  if (rows.length === 0) return NO_PURCHASES;
  const first = rows.reduce((a, r) => (r.date < a ? r.date : a), rows[0].date);
  const since90 = new Date(now.getTime() - 90 * DAY);
  let spent = 0;
  for (const r of rows) if (r.date >= since90 && r.date <= now) spent += r.qty * r.unitEk + r.buyShipping;
  const start = first > since90 ? first : since90;
  const coverageDays = Math.min(90, Math.max(1, Math.ceil((now.getTime() - start.getTime()) / DAY)));
  return { spentLast90d: spent, coverageDays, firstDate: first, recordCount: rows.length };
}

export interface CapitalFacts {
  /** Σ Bestand × EK/Stk ueber aktive Artikel (capitalByGroup mit ekOrMarketOf: fehlender EK = Cardmarket-Marktwert, Chris 03.12.). */
  boundCapitalEk: number;
  /** Davon nach Cardmarket-Marktwert geschaetzt (kein EK bekannt). */
  capitalEstimatedByMarket: number;
  /** Artikel mit Bestand, die in boundCapitalEk eingehen. */
  articlesWithKnownCapital: number;
  /** Aktive Artikel mit Bestand > 0, die weder EK noch Marktwert haben -> Kapital nicht bezifferbar. */
  articlesStockWithoutEk: number;
  /** Deren Bestand in Stk (damit die Luecke eine Groesse hat). */
  stockUnitsWithoutEk: number;
  /** Σ Bestand × Listen-VK (potenzieller Umsatz), ueber aktive Artikel mit Listen-VK. */
  potentialRevenueVk: number;
  /** Σ Bestand (Stk) aktiver Artikel. */
  stockUnits: number;
  /** Reichweite in Monaten = gebundenes Kapital / Ø Wareneinsatz je Monat (365-T-Basis); null ohne Basis. */
  reachMonths: number | null;
  /** GMROI = Σ DB I (365 T) ÷ gebundenes Kapital; Fenster mit Menge > 0 und EK 0 zaehlen nicht mit. null ohne Kapital. */
  gmroi: number | null;
  /** Artikel mit Verkaeufen in 365 T, aber ohne EK im Fenster -- fallen aus Reichweite und GMROI heraus. */
  salesWithoutEkArticles: number;
  /** Deren Anteil am 365-T-Umsatz (0..1); null ohne Umsatz. */
  salesWithoutEkRevenueShare: number | null;
  /** Einkaufstempo: Einkauf je Monat, nur ueber den erfassten Zeitraum geteilt; null ohne Daten oder bei weniger als sieben Tagen Erfassung. */
  purchasePerMonth: number | null;
  /** Tage, die dem Einkaufstempo zugrunde liegen, und der erste erfasste Einkauf. */
  purchaseCoverageDays: number | null;
  purchaseSince: Date | null;
  /** Ø Wareneinkauf je Monat laut EÜR (Zeile 27), statt des festen Planwerts. */
  euerEinkauf: EinkaufSchnitt | null;
  /** true, wenn ein Bestandsimport vorliegt (irgendein aktiver Artikel). */
  stockImported: boolean;
}

export function computeCapital(articles: ArticleAggregate[], sortiment: SortimentRow[], purchases: PurchaseFacts, euerEinkauf: EinkaufSchnitt | null = null): CapitalFacts {
  let potentialRevenueVk = 0;
  let stockUnits = 0;
  let stockImported = false;
  let articlesStockWithoutEk = 0;
  let stockUnitsWithoutEk = 0;
  let capitalEstimatedByMarket = 0;
  const rows: CapitalRowInput[] = [];
  for (const r of sortiment) {
    if (!r.active || r.hidden) continue;
    stockImported = true;
    stockUnits += r.stock;
    if (r.stock > 0 && r.listingVk !== null && r.listingVk > 0) potentialRevenueVk += r.stock * r.listingVk;
    const e = ekOrMarketOf(r);
    if (r.stock > 0) {
      if (e.ek <= 0) {
        articlesStockWithoutEk++;
        stockUnitsWithoutEk += r.stock;
      } else if (e.estimated) capitalEstimatedByMarket += r.stock * e.ek;
    }
    rows.push({ active: true, hidden: false, stock: r.stock, ek: e.ek, ekMissing: e.ek <= 0, units365: r.windows["365"]?.qty ?? 0, lifecycle: r.lifecycle ?? null, group: "alle" });
  }
  const groups = capitalByGroup(rows);
  const boundCapitalEk = groups.reduce((n, g) => n + g.capital, 0);
  const articlesWithKnownCapital = groups.reduce((n, g) => n + g.articles - g.withoutEk, 0);

  // Reichweite/GMROI nur ueber Fenster mit bekanntem EK (Opus 14.11.): fehlt der EK, stuende sonst ein
  // Wareneinsatz von 0 im Nenner bzw. ein voller Erloes als Rohertrag im Zaehler.
  let ek365 = 0;
  let dbI365 = 0;
  let revenueAll365 = 0;
  let revenueNoEk365 = 0;
  let salesWithoutEkArticles = 0;
  for (const art of articles) {
    const w = art.windows["365"];
    if (!w || w.qty <= 0) continue;
    revenueAll365 += w.revenue;
    if (w.ek > 0) {
      ek365 += w.ek;
      dbI365 += w.dbI;
    } else {
      revenueNoEk365 += w.revenue;
      salesWithoutEkArticles++;
    }
  }
  const gmroi = boundCapitalEk > 0 && ek365 > 0 ? dbI365 / boundCapitalEk : null;
  const salesWithoutEkRevenueShare = revenueAll365 > 0 ? revenueNoEk365 / revenueAll365 : null;
  const reachMonths = boundCapitalEk > 0 && ek365 > 0 ? boundCapitalEk / (ek365 / 12) : null;

  const days = purchases.coverageDays;
  const purchasePerMonth = purchases.spentLast90d === null || days === null || days < MIN_COVERAGE_DAYS ? null : (purchases.spentLast90d / days) * DAYS_PER_MONTH;

  return {
    boundCapitalEk,
    capitalEstimatedByMarket,
    articlesWithKnownCapital,
    articlesStockWithoutEk,
    stockUnitsWithoutEk,
    potentialRevenueVk,
    stockUnits,
    reachMonths,
    gmroi,
    salesWithoutEkArticles,
    salesWithoutEkRevenueShare,
    purchasePerMonth,
    purchaseCoverageDays: days,
    purchaseSince: purchases.firstDate,
    euerEinkauf,
    stockImported,
  };
}
