import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { loadPriceMoves } from "../market/priceAlert";
import { loadForecast } from "../forecast/store";
import { buildModel } from "../forecast/model";
import { quarterOfDay, quarterRange, REGEL_START } from "../tax/quarter";
import { taxReminders, FRIST_VORLAUF_TAGE, type TaxReminder } from "../tax/reminders";
import { ustLiquiditaet, zahlplanAb, type ZahlplanEintrag } from "../tax/zahlung";
import { loadFiled, loadQuarterTax, loadTaxOrders } from "../tax/load";
import { buildMorningReport, catchUpDays, type MorningInput, type MorningReport, type MorningState, type RennerArticle, EMPTY_STATE, RENNER_MIN_STUECK, RENNER_MAX_BESTAND } from "./morning";
import { loadKorb } from "../reorder/load";
import { korbStand, type KorbStand } from "../reorder/basket";
import { loadTestsForReport } from "../experiments/testsStore";
import { isEbayConnected, loadAdsSync } from "../ebay/adsSync";
import { loadMorningCalendar, loadMorningDone, loadMorningSettings, loadMorningState } from "./store";

const r2 = (n: number) => Math.round(n * 100) / 100;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** Renner-Kandidaten: aktive, sichtbare Artikel mit Bestand höchstens 1 und genug Verkäufen in 365 Tagen (aus `Sale`). */
export async function loadRennerArticles(prisma: PrismaClient, now: Date): Promise<RennerArticle[]> {
  const since = new Date(now.getTime() - 365 * 86_400_000);
  const sold = await prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: since } }, _sum: { qty: true }, _max: { soldAt: true } });
  const ids = sold.filter((s) => (s._sum.qty ?? 0) >= RENNER_MIN_STUECK).map((s) => s.articleId);
  if (ids.length === 0) return [];
  const arts = await prisma.article.findMany({
    where: { id: { in: ids }, active: true, hidden: false, stock: { lte: RENNER_MAX_BESTAND } },
    select: { id: true, nameRaw: true, active: true, hidden: true, stock: true, reorderSnoozeUntil: true, reorderedAt: true },
  });
  const by = new Map(sold.map((s) => [s.articleId, s]));
  return arts.map((a) => {
    const s = by.get(a.id);
    return {
      id: a.id,
      name: a.nameRaw.replace(/^Yu-Gi-Oh!\s*/i, "").replace(/\s+/g, " ").trim(),
      active: a.active,
      hidden: a.hidden,
      stock: a.stock,
      units365: s?._sum.qty ?? 0,
      lastSoldAt: s?._max.soldAt ? dayKey(s._max.soldAt.toISOString()) : null,
      snoozeUntil: a.reorderSnoozeUntil ? a.reorderSnoozeUntil.toISOString() : null,
      reorderedAt: a.reorderedAt ? a.reorderedAt.toISOString() : null,
    };
  });
}

/** Erinnerungen zur Umsatzsteuer für die Tage `days` (seit dem letzten Lauf): Rücklage am Monatsersten, Fristen 14 und 3 Tage vorher. */
export async function loadTaxReminders(prisma: PrismaClient, days: string[], now: Date): Promise<TaxReminder[]> {
  const relevant = days.filter((d) => d >= "2026-12-01");
  if (relevant.length === 0) return [];
  const filed = await loadFiled(prisma);
  // Rücklage: Bruttoumsatz des Vormonats (wie `loadTaxOrders`, inklusive Käufer-Versand), nur wenn ein Monatserster dabei ist.
  const monthGross: Record<string, number> = {};
  for (const d of relevant.filter((x) => x.slice(8, 10) === "01")) {
    const idx = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 2;
    const y = Math.floor(idx / 12);
    const m = String((idx % 12) + 1).padStart(2, "0");
    const last = new Date(Date.UTC(y, (idx % 12) + 1, 0)).getUTCDate();
    const orders = await loadTaxOrders(prisma, `${y}-${m}-01`, `${y}-${m}-${last}`);
    monthGross[`${y}-${m}`] = r2(orders.reduce((s, o) => s + o.revenue + o.shipping, 0));
  }
  // Zahlplan wie auf der Steuerseite (Forecast-Schätzung), ab dem ersten der Tage.
  let plan: ZahlplanEintrag[] = [];
  try {
    const fc = await loadForecast(prisma);
    const model = buildModel(fc.euer, fc.settings, fc.adjustments, fc.faktoren, now);
    const liq = ustLiquiditaet({ 2026: model.rows[2026].map((r) => r.Zl), 2027: model.rows[2027].map((r) => r.Zl), 2028: model.rows[2028].map((r) => r.Zl) }, fc.ustRegel);
    plan = zahlplanAb(relevant[0], liq, fc.ustRegel, 8);
  } catch {
    plan = [];
  }
  const today = relevant[relevant.length - 1];
  // Ist das Quartal der Frist schon vorbei, ist die echte Zahllast genauer als die Schätzung.
  plan = await Promise.all(
    plan.map(async (p) => {
      const tage = daysBetween(today, p.due);
      if (tage < 0 || tage > Math.max(...FRIST_VORLAUF_TAGE) || p.label.includes("Sondervorauszahlung")) return p;
      const real = await realZahllast(prisma, p.key, today);
      return real === null ? p : { ...p, betrag: real };
    }),
  );
  return relevant.flatMap((d) => taxReminders(d, { monthGross, plan, filed }));
}

/** Echte Zahllast zu einem Zahlplan-Schlüssel ("2027-Q1" oder "2027-M03"), nur wenn der Zeitraum abgeschlossen ist. */
async function realZahllast(prisma: PrismaClient, key: string, today: string): Promise<number | null> {
  const q = /^(\d{4})-Q([1-4])$/.exec(key);
  if (q) {
    const id = { year: Number(q[1]), q: Number(q[2]) };
    if (quarterRange(id).to >= today || quarterRange(id).from < REGEL_START) return null;
    return (await loadQuarterTax(prisma, id)).zahllast;
  }
  const m = /^(\d{4})-M(\d{2})$/.exec(key);
  if (m) {
    const day = `${m[1]}-${m[2]}-01`;
    const t = await loadQuarterTax(prisma, quarterOfDay(day));
    const month = t.months.find((x) => x.month === `${m[1]}-${m[2]}`);
    const end = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).toISOString().slice(0, 10);
    if (!month || end >= today || day < REGEL_START) return null;
    return r2(month.ust - month.vorsteuer);
  }
  return null;
}

export interface LoadOptions {
  /** Merker („schon gemeldet“) beachten? Der Versand ja, die Live-Ansicht „Heute zu tun“ nein. */
  useState: boolean;
  /** Fenster für Marktwert-Angebote in Stunden. Großzügig: je Artikel gibt es ohnehin nur die Zeile des letzten Marktlaufs, Doppelmeldungen verhindert die 7-Tage-Sperre. */
  marketSinceHours?: number;
}

/** Eine Quelle laden; scheitert sie, bleibt der Rest des Berichts stehen und die Quelle wird als Hinweis genannt. */
async function safe<T>(name: string, fehler: string[], p: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await p();
  } catch (err) {
    console.error(`[morgenbericht] ${name}:`, err);
    fehler.push(name);
    return fallback;
  }
}

export async function loadMorningInput(prisma: PrismaClient, now: Date, opts: LoadOptions): Promise<{ input: MorningInput; today: string; state: MorningState }> {
  const today = dayKey(now.toISOString());
  const fehler: string[] = [];
  const [settings, state, calendar, done] = await Promise.all([
    safe("Einstellungen", fehler, () => loadMorningSettings(prisma), { hour: 8, marketAlertsInReport: true }),
    safe("Merker", fehler, () => loadMorningState(prisma), { ...EMPTY_STATE, rennerShown: {}, offen: {} }),
    safe("Termine", fehler, () => loadMorningCalendar(prisma), []),
    safe("Häkchen", fehler, () => loadMorningDone(prisma, today), {}),
  ]);
  // Versand: alle Tage seit dem letzten Lauf (nichts geht verloren, wenn ein Bericht ausfiel); Ansicht: nur heute.
  const days = opts.useState ? catchUpDays(state.lastRunDay, today) : [today];
  const [articles, tax, reportAt, tests, priceMoves, autoAds, korb] = await Promise.all([
    safe("Renner", fehler, () => loadRennerArticles(prisma, now), [] as RennerArticle[]),
    safe("Steuer", fehler, () => loadTaxReminders(prisma, days, now), [] as TaxReminder[]),
    safe("Kampagnenbericht", fehler, () => prisma.article.aggregate({ _max: { trafficAt: true } }).then((r) => r._max.trafficAt), null),
    safe("Tests", fehler, () => loadTestsForReport(prisma), []),
    settings.marketAlertsInReport ? safe("Marktwerte", fehler, () => loadPriceMoves(prisma, now, opts.marketSinceHours ?? 7 * 24, !opts.useState), []) : Promise.resolve([]),
    // Automatischer Abruf der Anzeigenzahlen (P8b)
    safe("eBay-Abruf", fehler, async () => {
      const adsSync = await loadAdsSync(prisma);
      return { connected: await isEbayConnected(prisma, now), attempted: !!adsSync.lastAttemptAt, error: adsSync.lastError };
    }, null),
    // Einkaufskorb (Hebel 1): nur, wenn „Korb bestellen“ gilt
    safe("Einkaufskorb", fehler, async () => korbStand(await loadKorb(prisma, now)), null as KorbStand | null),
  ]);
  const use: MorningState = opts.useState ? state : { ...EMPTY_STATE, rennerShown: {}, lastRunDay: state.lastRunDay, offen: state.offen };
  return {
    today,
    state,
    input: { articles, priceMoves, tax, calendar, reportAt: reportAt ? reportAt.toISOString().slice(0, 10) : null, autoAds, state: use, tests, korb, days, done, now: now.toISOString(), fehler },
  };
}

/** „Heute zu tun“ für die Seite: dieselbe Rechnung wie der Bericht, aber ohne „schon gemeldet“; Abgehaktes fehlt. */
export async function liveMorningReport(prisma: PrismaClient, now: Date = new Date()): Promise<MorningReport> {
  const { input, today } = await loadMorningInput(prisma, now, { useState: false });
  return buildMorningReport(input, today);
}
