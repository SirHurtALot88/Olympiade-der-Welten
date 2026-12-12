import type { PrismaClient } from "@prisma/client";
import { loadArticleAggregatesCached } from "../dashboard/sortimentCache";
import { shopVolumeFromAggregates } from "../dashboard/viewModel";
import { articlesInRunningTests } from "../experiments/store";
import { dayKey } from "../orders/days";
import { dbBeforeAds } from "./economics";
import { pickPeriods, type OfferPeriod } from "./periods";
import { currentRate, loadRateHistory, type RateSource } from "./rates";
import { loadRegelwerk, regelwerkAktiv } from "./regelwerkLoad";
import { buildRoasHistory, reportDays, type AdReportSummary, type ListingFactBatch, type RoasRow } from "./roas";
import { adCap, decideStep, lowerQuartileByClass, priceClass, SWEET_LOCK_DAYS, SWEET_REASON, type StepAction } from "./step";

/** Eine Zeile der Liste je Angebot. */
export interface AdOfferRow {
  articleId: string;
  name: string;
  itemId: string;
  price: number;
  stock: number;
  /** DB II je Stück vor Anzeigen (netto), null = EK fehlt. */
  db: number | null;
  /** Anzeigenumsatz des Angebots im neuesten Bericht, auf 30 Tage umgerechnet; null = keiner. Grundlage für „Wirkung in €“. */
  adRevenue30: number | null;
  cap: number;
  rate: number;
  rateSource: RateSource | "start";
  rateSince: string | null;
  action: StepAction;
  newRate: number;
  reason: string;
  /** Zahlen des Berichts, aus dem die Regel entschieden hat (null = noch keiner). */
  sold: number | null;
  impressions: number | null;
  days: number | null;
}

export interface AdsPageData {
  today: string;
  /** Verlauf der Berichte (neuester zuerst). */
  reports: RoasRow[];
  rows: AdOfferRow[];
  /** Es gibt Berichts-Schnappschüsse (sonst Hinweis zum Import). */
  hasReports: boolean;
  /** Letzter Bericht: Zeitraum und Gesamttempo der Anzeigenverkäufe. */
  latest: { periodStart: Date; periodEnd: Date; adTempo: number } | null;
}

/** Lädt alles für `/anzeigen`: Berichtsverlauf und je aktivem Angebot Satz, Obergrenze und Vorschlag der Schritt-Regel. */
export async function loadAdsPage(prisma: PrismaClient, now: Date = new Date()): Promise<AdsPageData> {
  const today = dayKey(now.toISOString());
  const [{ aggregates, allAggregates, costSettings }, reportRows, factRows, history, inTest] = await Promise.all([
    loadArticleAggregatesCached(prisma),
    prisma.adReport.findMany({ orderBy: { periodEnd: "desc" } }),
    prisma.ebayListingFact.groupBy({ by: ["importBatchId"], _min: { reportFrom: true }, _max: { reportTo: true }, _sum: { adFeesPremium: true, adFeesExternal: true } }),
    loadRateHistory(prisma),
    articlesInRunningTests(prisma),
  ]);
  const reports: AdReportSummary[] = reportRows;
  const facts: ListingFactBatch[] = factRows
    .filter((f) => f._min.reportFrom && f._max.reportTo)
    .map((f) => ({ reportFrom: f._min.reportFrom as Date, reportTo: f._max.reportTo as Date, adFeesPremium: f._sum.adFeesPremium ?? 0, adFeesExternal: f._sum.adFeesExternal ?? 0 }));
  const history0 = buildRoasHistory(reports, facts);
  if (reports.length === 0) return { today, reports: history0, rows: [], hasReports: false, latest: null };

  const latestReport = reports[0];
  const latestDays = reportDays(latestReport.periodStart, latestReport.periodEnd);
  const latestAdTempo = latestReport.adSold / latestDays;

  const snap = await prisma.adReportRow.findMany({
    select: { articleId: true, active: true, price: true, adImpressions: true, adSold: true, organicSold: true, adRevenue: true, report: { select: { id: true, periodStart: true, periodEnd: true } } },
  });
  const byArticle = new Map<string, OfferPeriod[]>();
  const latestImp: { price: number; impressionsPerDay: number }[] = [];
  const latestRevenue = new Map<string, number>();
  for (const r of snap) {
    const p = r.report;
    if (r.articleId) (byArticle.get(r.articleId) ?? byArticle.set(r.articleId, []).get(r.articleId)!).push({ periodStart: p.periodStart, periodEnd: p.periodEnd, adImpressions: r.adImpressions, adSold: r.adSold, organicSold: r.organicSold });
    if (p.id === latestReport.id && r.articleId) latestRevenue.set(r.articleId, (latestRevenue.get(r.articleId) ?? 0) + r.adRevenue);
    if (p.id === latestReport.id && r.active && r.price && r.price > 0) latestImp.push({ price: r.price, impressionsPerDay: r.adImpressions / latestDays });
  }
  const quartiles = lowerQuartileByClass(latestImp);
  const shop = shopVolumeFromAggregates(allAggregates, costSettings);

  const rows: AdOfferRow[] = [];
  for (const a of aggregates) {
    if (a.ebayActive !== true || !a.ebayItemId) continue;
    const price = a.currentVk && a.currentVk > 0 ? a.currentVk : 0;
    if (price <= 0) continue;
    const ref = a.windows["365"] ?? a.windows.all;
    const ek = a.currentEk && a.currentEk > 0 ? a.currentEk : ref && ref.qty > 0 ? ref.ek / ref.qty : null;
    const econ = dbBeforeAds({ ek, vk: price, packQty: a.packQty, shop }, costSettings);
    const hist = history.get(a.articleId);
    const { rate, entry } = currentRate(hist);
    const since = entry ? dayKey(entry.since.toISOString()) : null;
    const lock = [...(hist ?? [])].reverse().find((h) => h.reason?.startsWith(SWEET_REASON));
    const lockUntil = lock ? dayKey(new Date(lock.since.getTime() + SWEET_LOCK_DAYS * 86_400_000).toISOString()) : null;
    const { current, before } = pickPeriods(byArticle.get(a.articleId) ?? [], since);
    const q = quartiles[priceClass(price)] ?? null;
    const res = decideStep({
      today,
      rate,
      rateSince: since,
      prevRate: entry?.prevRate ?? null,
      sweetLockUntil: lockUntil,
      active: true,
      stock: a.stock,
      dbBeforeAds: econ?.db ?? null,
      price,
      inTest: inTest.has(a.articleId),
      current,
      before,
      lowQuartileImpressions: q,
      totalAdTempo: latestAdTempo,
    });
    rows.push({
      articleId: a.articleId,
      name: a.nameRaw,
      itemId: a.ebayItemId,
      price,
      stock: a.stock,
      db: econ?.db ?? null,
      adRevenue30: latestRevenue.has(a.articleId) ? Math.round((latestRevenue.get(a.articleId)! / latestDays) * 30 * 100) / 100 : null,
      cap: adCap(econ?.db ?? null, price),
      rate,
      rateSource: entry?.source ?? "start",
      rateSince: since,
      action: res.action,
      newRate: res.newRate,
      reason: res.reason,
      sold: current ? current.adSold + current.organicSold : null,
      impressions: current ? current.adImpressions : null,
      days: current ? current.days : null,
    });
  }
  // Ab dem Start des Regelwerks (14.12.2026) löst es die alte Schritt-Regel ab: Vorschläge, Grund und neuer Satz kommen aus der Montags-Runde.
  // An Nicht-Montagen ist es nur eine Vorschau (Aktion „warten“), übernommen wird nur in der Runde.
  if (regelwerkAktiv(today)) {
    const rw = await loadRegelwerk(prisma, now);
    const byId = new Map(rw.vorschlaege.map((v) => [v.articleId, v]));
    for (const r of rows) {
      const v = byId.get(r.articleId);
      if (!v) continue;
      const aendert = (v.aktion === "senken" || v.aktion === "anheben" || v.aktion === "zurück") && v.neuerSatz !== v.rate;
      if (aendert && !rw.vorschau) {
        r.action = v.neuerSatz > v.rate ? "+1" : "-1";
        r.newRate = v.neuerSatz;
        r.reason = v.grund;
      } else {
        r.action = aendert ? "warten" : v.aktion === "warten" ? "warten" : "halten";
        r.newRate = r.rate;
        r.reason = aendert ? `Vorschau (nächste Runde ${rw.rundenDatum.slice(8, 10)}.${rw.rundenDatum.slice(5, 7)}.): ${v.grund}` : v.grund;
      }
    }
  }
  return { today, reports: history0, rows, hasReports: true, latest: { periodStart: latestReport.periodStart, periodEnd: latestReport.periodEnd, adTempo: latestAdTempo } };
}
