import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { loadRateHistory } from "./rates";
import {
  actualRate,
  addDays,
  buildWeekReview,
  clickRate,
  isoWeek,
  pctChange,
  rateChangesInWeek,
  roasOf,
  sumStats,
  totalSold,
  weekLabel,
  weekRange,
  type ChangeEffect,
  type WeekStats,
} from "./weeks";

/** Zahlen und Satzänderungen je Woche für die Seite `/anzeigen/wochen` und für die Auswertung (nur Datenbank, nie eBay). */

const statsOf = (r: { adImpressions: number; adClicks: number; adSold: number; organicSold: number; organicImpressions: number; adRevenue: number; adFees: number }): WeekStats => ({
  adImpressions: r.adImpressions,
  adClicks: r.adClicks,
  adSold: r.adSold,
  organicSold: r.organicSold,
  organicImpressions: r.organicImpressions,
  adRevenue: r.adRevenue,
  adFees: r.adFees,
});

export interface WeekRef {
  id: string;
  /** Montag als YYYY-MM-DD. */
  key: string;
}

/**
 * Geänderte Artikel je Woche mit ihren Zahlen in der Vorwoche und in dieser Woche. `weeks`: die gefragten Wochen; `prevOf`: ID der Vorwoche in der
 * Datenbank (oder fehlt). Satzänderungen kommen aus dem Verlauf `AdRate`.
 */
export async function loadChangeEffects(prisma: PrismaClient, weeks: WeekRef[], prevOf: Map<string, string | null>): Promise<Map<string, ChangeEffect[]>> {
  const history = await loadRateHistory(prisma);
  const changesByWeek = new Map(weeks.map((w) => [w.key, rateChangesInWeek(history, weekRange(w.key))]));
  const ids = [...new Set([...changesByWeek.values()].flatMap((c) => c.map((x) => x.articleId)))];
  const out = new Map<string, ChangeEffect[]>();
  if (ids.length === 0) {
    for (const w of weeks) out.set(w.key, []);
    return out;
  }
  const weekIds = [...new Set([...weeks.map((w) => w.id), ...weeks.map((w) => prevOf.get(w.key)).filter((x): x is string => !!x)])];
  const [rows, arts] = await Promise.all([
    prisma.adWeekRow.findMany({
      where: { weekId: { in: weekIds }, articleId: { in: ids } },
      select: { weekId: true, articleId: true, title: true, adImpressions: true, adClicks: true, adSold: true, organicSold: true, organicImpressions: true, adRevenue: true, adFees: true },
    }),
    prisma.article.findMany({ where: { id: { in: ids } }, select: { id: true, nameRaw: true } }),
  ]);
  const name = new Map(arts.map((a) => [a.id, a.nameRaw]));
  const stat = new Map<string, WeekStats>();
  for (const r of rows) {
    const k = `${r.weekId}|${r.articleId}`;
    const s = statsOf(r);
    stat.set(k, stat.has(k) ? sumStats([stat.get(k) as WeekStats, s]) : s);
    if (r.articleId && !name.has(r.articleId) && r.title) name.set(r.articleId, r.title);
  }
  for (const w of weeks) {
    const prevId = prevOf.get(w.key) ?? null;
    out.set(
      w.key,
      (changesByWeek.get(w.key) ?? []).map((c) => ({
        articleId: c.articleId,
        name: name.get(c.articleId) ?? c.articleId,
        from: c.from,
        to: c.to,
        reason: c.reason,
        before: prevId ? (stat.get(`${prevId}|${c.articleId}`) ?? null) : null,
        after: stat.get(`${w.id}|${c.articleId}`) ?? null,
      })),
    );
  }
  return out;
}

/** Auswertung einer gespeicherten Woche (Stichpunkte); null, wenn die Woche fehlt. */
export async function computeWeekReview(prisma: PrismaClient, weekStart: string): Promise<string[] | null> {
  const [week, prev] = await Promise.all([
    prisma.adWeek.findUnique({ where: { weekStart: weekRange(weekStart).from } }),
    prisma.adWeek.findUnique({ where: { weekStart: weekRange(addDays(weekStart, -7)).from } }),
  ]);
  if (!week) return null;
  const effects = await loadChangeEffects(prisma, [{ id: week.id, key: weekStart }], new Map([[weekStart, prev?.id ?? null]]));
  return buildWeekReview({ week: statsOf(week), prev: prev ? statsOf(prev) : null, weekStart, changes: effects.get(weekStart) ?? [] });
}

export function parseReview(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

// ---------- Seite ----------

export interface WeekChangeView {
  articleId: string;
  name: string;
  from: number;
  to: number;
  reason: string | null;
  before: WeekStats | null;
  after: WeekStats | null;
}

export interface WeekView {
  key: string;
  label: string;
  kw: number;
  offers: number;
  stats: WeekStats;
  actualRate: number | null;
  rateMin: number | null;
  rateMax: number | null;
  rateAvg: number | null;
  clickRate: number | null;
  roas: number | null;
  sold: number;
  /** Veränderung gegen die Vorwoche in Prozent (null ohne Vorwoche oder bei 0). */
  delta: { impressions: number | null; clicks: number | null; sold: number | null; revenue: number | null; fees: number | null; actualRate: number | null } | null;
  review: string[];
  changes: WeekChangeView[];
  fetchedAt: string;
}

export interface WeeksPageData {
  weeks: WeekView[];
}

/** Lädt die letzten `limit` Wochen (neueste zuerst) mit Veränderung gegen die Vorwoche und den Satzänderungen. */
export async function loadWeeksPage(prisma: PrismaClient, limit = 12): Promise<WeeksPageData> {
  const rows = await prisma.adWeek.findMany({ orderBy: { weekStart: "desc" }, take: limit + 1 });
  if (rows.length === 0) return { weeks: [] };
  const key = (d: Date) => dayKey(d.toISOString());
  const byKey = new Map(rows.map((r) => [key(r.weekStart), r]));
  const shown = rows.slice(0, limit);
  const refs: WeekRef[] = shown.map((r) => ({ id: r.id, key: key(r.weekStart) }));
  const prevOf = new Map(refs.map((r) => [r.key, byKey.get(addDays(r.key, -7))?.id ?? null]));
  const effects = await loadChangeEffects(prisma, refs, prevOf);
  const weeks: WeekView[] = shown.map((r) => {
    const k = key(r.weekStart);
    const stats = statsOf(r);
    const p = byKey.get(addDays(k, -7));
    const ps = p ? statsOf(p) : null;
    const rate = actualRate(stats);
    const changes = effects.get(k) ?? [];
    const stored = parseReview(r.review);
    return {
      key: k,
      label: weekLabel(k),
      kw: isoWeek(k),
      offers: r.offers,
      stats,
      actualRate: rate,
      rateMin: r.rateMin,
      rateMax: r.rateMax,
      rateAvg: r.rateAvg,
      clickRate: clickRate(stats),
      roas: roasOf(stats),
      sold: totalSold(stats),
      delta: ps
        ? {
            impressions: pctChange(stats.adImpressions, ps.adImpressions),
            clicks: pctChange(stats.adClicks, ps.adClicks),
            sold: pctChange(totalSold(stats), totalSold(ps)),
            revenue: pctChange(stats.adRevenue, ps.adRevenue),
            fees: pctChange(stats.adFees, ps.adFees),
            actualRate: (() => {
              const pr = actualRate(ps);
              return rate !== null && pr !== null ? rate - pr : null;
            })(),
          }
        : null,
      review: stored.length > 0 ? stored : buildWeekReview({ week: stats, prev: ps, weekStart: k, changes }),
      changes,
      fetchedAt: r.fetchedAt.toISOString(),
    };
  });
  return { weeks };
}
