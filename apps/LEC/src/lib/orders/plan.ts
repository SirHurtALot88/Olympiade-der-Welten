import type { PrismaClient } from "@prisma/client";
import { loadForecast } from "../forecast/store";
import { budgetRows, buildModel, YEARS, type Year } from "../forecast/model";
import { dayKey, startOfBerlinDay } from "./days";
import { sheetPurchaseForMonth } from "./purchaseSheet";
import type { OrderSums } from "./days";

/**
 * Monat gegen Plan (Chris, 03.12.2026): der gespeicherte Forecast (bzw. das festgeschriebene Budget des Jahres) gibt Umsatz und
 * Wareneinkauf des laufenden Monats vor; die Bestellliste vergleicht tagesgenau anteilig damit.
 */
export interface MonthPlan {
  source: "budget" | "forecast";
  /** Plan für den ganzen Monat. */
  revenue: number;
  purchase: number;
  /** Plan-Ergebnis des ganzen Monats nach Umsatzsteuer (EÜR-Sicht: Umsatz − Wareneinkauf − Gebühren − Betriebskosten − Zahllast). */
  profit: number;
  /** Anteil des Monats bis heute (Tage bisher ÷ Tage im Monat). */
  share: number;
  day: number;
  daysInMonth: number;
}

export async function loadMonthPlan(prisma: PrismaClient, now: Date = new Date()): Promise<MonthPlan | null> {
  const key = dayKey(now.toISOString());
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7)) - 1;
  if (!YEARS.includes(year as Year)) return null;
  const data = await loadForecast(prisma);
  const useBudget = year === 2026 && data.budget !== null;
  const row = useBudget ? budgetRows(data.budget!)[month] : buildModel(data.euer, data.settings, data.adjustments, data.faktoren, now).rows[year as Year][month];
  if (!row || row.U <= 0) return null;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Number(key.slice(8, 10));
  return { source: useBudget ? "budget" : "forecast", revenue: row.U, purchase: row.WE, profit: row.En, share: day / daysInMonth, day, daysInMonth };
}

/** Plan-Umsatz für einzelne Tage (JJJJ-MM-TT): Monatsplan ÷ Tage des Monats, auch über einen Monatswechsel (Woche über den 1.). */
export async function planRevenueForDays(prisma: PrismaClient, days: string[], now: Date = new Date()): Promise<number | null> {
  if (days.length === 0) return 0;
  const data = await loadForecast(prisma);
  const model = buildModel(data.euer, data.settings, data.adjustments, data.faktoren, now);
  const budget = data.budget ? budgetRows(data.budget) : null;
  let sum = 0;
  for (const d of days) {
    const year = Number(d.slice(0, 4));
    const month = Number(d.slice(5, 7)) - 1;
    if (!YEARS.includes(year as Year)) return null;
    const row = year === 2026 && budget ? budget[month] : model.rows[year as Year][month];
    if (!row) return null;
    sum += row.U / new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  }
  return sum;
}

/** Tage (JJJJ-MM-TT) von `from` bis `to` einschließlich. */
export function daysFromTo(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** Wareneinkauf des laufenden Monats laut LEC (erkannte Einkäufe: Billbee-Bestandszugänge und Cardmarket), EK plus Einkaufsversand. */
export async function purchasesThisMonth(prisma: PrismaClient, now: Date = new Date()): Promise<number> {
  const key = dayKey(now.toISOString());
  const from = startOfBerlinDay(`${key.slice(0, 7)}-01`);
  const rows = await prisma.purchase.findMany({ where: { date: { gte: from } }, select: { qty: true, unitEk: true, buyShipping: true } });
  return rows.reduce((s, r) => s + r.qty * r.unitEk + (r.buyShipping ?? 0), 0);
}

const TARGET_KEY = "orderTargets";
/** Ziel-DB-II-Quote der Bestellungen. 50 % deckt Fixkosten, Umsatzsteuer und rund 600 € Gewinn im Monat bei 2.230 € Umsatz (Rechnung 03.12.2026). */
export const DEFAULT_DB2_TARGET = 0.5;

export async function loadDb2Target(prisma: PrismaClient): Promise<number> {
  const row = await prisma.appSetting.findUnique({ where: { key: TARGET_KEY } });
  if (!row) return DEFAULT_DB2_TARGET;
  try {
    const v = JSON.parse(row.value) as { db2?: unknown };
    return typeof v.db2 === "number" && v.db2 > 0 && v.db2 < 1 ? v.db2 : DEFAULT_DB2_TARGET;
  } catch {
    return DEFAULT_DB2_TARGET;
  }
}

/** Ampel für den Einkauf gegen das anteilige Plan-Budget: bis 90 % grün, bis 110 % gelb, darüber rot. */
export function purchaseTone(spent: number, budgetToDate: number): "good" | "warn" | "crit" {
  if (budgetToDate <= 0) return spent > 0 ? "crit" : "good";
  const r = spent / budgetToDate;
  return r <= 0.9 ? "good" : r <= 1.1 ? "warn" : "crit";
}

export interface EinkaufBudget {
  /** Einkauf des Monats (Tabelle „EK Cardmarket“, sonst die von LEC erkannten Zugänge) und das anteilige Plan-Budget bis heute. */
  spent: number;
  budget: number;
  fromSheet: boolean;
  tone: "good" | "warn" | "crit";
  /** Budget − Einkauf; negativ = drüber. */
  frei: number;
}

/** Ampel „Einkauf frei diesen Monat“ (zog von der Bestellliste in den Einkauf; zurzeit ohne Anzeige); null ohne Plan. */
export function einkaufBudget(spent: number, budgetToDate: number, fromSheet: boolean): EinkaufBudget {
  return { spent, budget: budgetToDate, fromSheet, tone: purchaseTone(spent, budgetToDate), frei: budgetToDate - spent };
}

/**
 * Einkauf gegen Plan im laufenden Monat (Chris, 06.12.2026): Einkauf aus der Tabelle, Einkaufsquote gegen die Plan-Quote und wie viel Gewinn
 * zum Plan fehlt, in EÜR-Sicht (Einkauf statt EK der verkauften Karten). Der Einkauf ist der Hebel, deshalb auch: wie viel bis Monatsende noch
 * eingekauft werden darf, damit der Monat den Plan-Gewinn hält (Rest des Monats wie geplant).
 */
export interface EinkaufGegenPlan {
  spent: number;
  fromSheet: boolean;
  /** Einkauf ÷ Umsatz (beide brutto wie in der EÜR); null ohne Umsatz. */
  quote: number | null;
  planQuote: number | null;
  /** Ergebnis bis heute: Umsatz nach Umsatzsteuer − direkte Kosten − Fixkosten − Einkauf; null, solange keine Bestellung einen Gewinn hat. */
  profit: number | null;
  /** Plan-Ergebnis anteilig bis heute. */
  planProfit: number;
  /** profit − planProfit; negativ = so viel fehlt zum Plan. */
  gap: number | null;
  /** Plan-Einkauf des ganzen Monats. */
  planPurchase: number;
  /** Einkauf, der bis Monatsende noch drin ist, damit der Monat den Plan-Gewinn hält; negativ = schon drüber. */
  frei: number | null;
  /** Plan-Einkauf anteilig bis heute. */
  planPurchaseToDate: number;
  /**
   * Bis heute noch frei (Chris 08.12.2026: „bis auf den aktuellen Tag runterbrechen“): Plan-Einkauf bis heute − Einkauf ± was Umsatz und Kosten
   * bis heute gegen den Plan liegen. Gleich `frei` minus dem Plan-Einkauf der restlichen Tage; negativ = heute schon über dem Plan.
   */
  freiHeute: number | null;
}

export function einkaufGegenPlan(
  s: Pick<OrderSums, "revenue" | "ust" | "gross" | "profit" | "profitRevenue">,
  fixed: number,
  spent: number,
  fromSheet: boolean,
  plan: Pick<MonthPlan, "revenue" | "purchase" | "profit" | "share">,
): EinkaufGegenPlan {
  const net = s.revenue - s.ust;
  // Direkte Kosten (eBay-Gebühr, Anzeigen, Porto, Verpackung) = Rohertrag − Deckungsbeitrag; Bestellungen ohne EK bekommen dieselbe Quote.
  const direct = s.gross !== null && s.profit !== null && s.profitRevenue > 0 ? ((s.gross - s.profit) * net) / s.profitRevenue : null;
  const op = direct !== null ? net - direct - fixed : null;
  const planProfit = plan.profit * plan.share;
  const planOp = (plan.profit + plan.purchase) * plan.share;
  const profit = op !== null ? op - spent : null;
  return {
    spent,
    fromSheet,
    quote: s.revenue > 0 ? spent / s.revenue : null,
    planQuote: plan.revenue > 0 ? plan.purchase / plan.revenue : null,
    profit,
    planProfit,
    gap: profit !== null ? profit - planProfit : null,
    planPurchase: plan.purchase,
    frei: op !== null ? plan.purchase - spent + (op - planOp) : null,
    planPurchaseToDate: plan.purchase * plan.share,
    freiHeute: op !== null ? plan.purchase * plan.share - spent + (op - planOp) : null,
  };
}

/** Einkauf des laufenden Monats: Tabelle „EK Cardmarket“, sonst die von LEC erkannten Zugänge. */
export async function loadMonthPurchase(prisma: PrismaClient, now: Date = new Date(), waitMs = 3000): Promise<{ spent: number; fromSheet: boolean }> {
  // Die Seite wartet höchstens `waitMs` auf Dropbox; danach gilt der letzte bekannte Wert bzw. die von LEC erkannten Zugänge.
  const [lec, sheet] = await Promise.all([purchasesThisMonth(prisma, now), sheetPurchaseForMonth(prisma, dayKey(now.toISOString()).slice(0, 7), fetch, waitMs)]);
  return { spent: sheet ?? lec, fromSheet: sheet !== null };
}

export async function loadEinkaufBudget(prisma: PrismaClient, now: Date = new Date()): Promise<EinkaufBudget | null> {
  const plan = await loadMonthPlan(prisma, now).catch(() => null);
  if (!plan) return null;
  const { spent, fromSheet } = await loadMonthPurchase(prisma, now);
  return einkaufBudget(spent, plan.purchase * plan.share, fromSheet);
}
