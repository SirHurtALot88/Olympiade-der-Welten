import type { PrismaClient } from "@prisma/client";
import { berlinDayAndHour } from "../dailyRun";
import { dayKey, startOfBerlinDay, weekStartKey } from "../orders/days";
import { adsSyncRunningSince, isEbayConnected } from "../ebay/adsSync";
import { fetchTraffic } from "../ebay/analytics";
import { istPrivatTitel } from "../sonstiges/regel";
import { bereinigePrivatAnzeigen } from "../sonstiges/anzeigenBereinigung";
import { buildCampaignFromApi } from "../ebay/campaignFromApi";
import { fetchAdListingReport, type AdListingRow } from "../ebay/marketing";
import { EbayError, getAccessToken } from "../ebay/oauth";
import { fetchActiveListings, type EbayListing } from "../ebay/trading";
import { loadRateHistory } from "./rates";
import { computeWeekReview } from "./weeksLoad";
import { addDays, missingWeekStarts, rateAt, setRateStats, sumStats, weekRange, type WeekStats } from "./weeks";
import { cleanWeekSync, EMPTY_WEEK_SYNC, type WeekSyncState } from "./weekState";

/**
 * Wochen-Schnappschuss der Anzeigen (Chris 12.12.2026): jeden Montag nachts die abgeschlossene Vorwoche (Montag bis Sonntag, Berliner Zeit) über die
 * eBay-Schnittstelle holen (nur lesen) und in `AdWeek`/`AdWeekRow` speichern, danach die regelbasierte Auswertung. Getrennt vom 14-Tage-Schnappschuss
 * (`AdReport`) und vom 90-Tage-Lauf in `adsSync.ts`: weder Schritt-Regel noch Anzeigen-Test sehen diese Tabellen.
 * Fehlt eine Woche (Fehler, Server aus), holt der nächste Lauf sie nach, höchstens 4 Wochen zurück. Ein Fehler lässt den alten Stand stehen.
 */

const KEY = "ebay.adsWeeks";
const CHUNK = 400;
/** Nachtfenster (Berliner Stunde, einschließlich); nie zwischen 6 und 9 Uhr (Chris). Eine Stunde später als der tägliche Abruf, damit beide sich nicht ins Gehege kommen. */
export const WEEK_SYNC_NIGHT_FROM = 2;
export const WEEK_SYNC_NIGHT_TO = 5;
/** Nach einem Fehler frühestens nach so vielen Stunden wieder versuchen. */
export const WEEK_SYNC_RETRY_HOURS = 6;

export async function loadWeekSync(prisma: PrismaClient): Promise<WeekSyncState> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return EMPTY_WEEK_SYNC;
  try {
    return cleanWeekSync(JSON.parse(row.value));
  } catch {
    return EMPTY_WEEK_SYNC;
  }
}

async function saveWeekSync(prisma: PrismaClient, s: WeekSyncState): Promise<void> {
  const value = JSON.stringify(s);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Welche Wochen jetzt zu holen sind (Montage, älteste zuerst); leer = nichts. */
export function weekSyncPlan(state: WeekSyncState, have: Iterable<string>, connected: boolean, now: Date): string[] {
  if (!connected) return [];
  const { hour } = berlinDayAndHour(now);
  if (hour < WEEK_SYNC_NIGHT_FROM || hour > WEEK_SYNC_NIGHT_TO) return [];
  if (state.lastError && state.lastAttemptAt && now.getTime() - new Date(state.lastAttemptAt).getTime() < WEEK_SYNC_RETRY_HOURS * 3_600_000) return [];
  return missingWeekStarts(now, have);
}

/** Eine Zeile je Angebot mit Aktivität im Zeitraum (Berliner Tage `from` bis `to`, Verkäufe von `startsAt` bis `endsAt`, exklusiv) über die drei eBay-Quellen. */
async function holeZeilen(
  prisma: PrismaClient,
  token: string,
  listings: EbayListing[],
  zeitraum: { from: Date; to: Date; startsAt: Date; endsAt: Date },
  fetchFn: typeof fetch,
  sleep?: (ms: number) => Promise<void>,
  stichtag?: Date,
) {
  const range = zeitraum;
  const ads: AdListingRow[] = await fetchAdListingReport(token, range.from, range.to, fetchFn, sleep ? { sleep } : {});
  const adSold = ads.reduce((a, r) => a + r.sold, 0);
  if (adSold > 0 && ads.every((r) => r.revenue === 0 && r.fees === 0)) {
    throw new EbayError(`Der Anzeigenbericht ab ${dayKey(range.from.toISOString())} hat ${adSold} Verkäufe, aber weder Umsatz noch Gebühr; nichts gespeichert.`);
  }
  const traffic = await fetchTraffic(token, [...listings.map((l) => l.itemId), ...ads.map((a) => a.itemId)], range.from, range.to, fetchFn);
  // Eigene Verkäufe der Woche je eBay-Artikelnummer: genau Montag 00:00 bis Montag 00:00 Berliner Zeit.
  const [sold, arts, history] = await Promise.all([
    prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: range.startsAt, lt: range.endsAt } }, _sum: { qty: true } }),
    prisma.article.findMany({ where: { ebayItemId: { not: null } }, select: { id: true, ebayItemId: true, nameRaw: true } }),
    loadRateHistory(prisma),
  ]);
  const itemOf = new Map(arts.map((a) => [a.id, a.ebayItemId as string]));
  const articleOf = new Map(arts.map((a) => [a.ebayItemId as string, a]));
  const salesByItem = new Map<string, number>();
  for (const s of sold) {
    const item = itemOf.get(s.articleId);
    if (item) salesByItem.set(item, (salesByItem.get(item) ?? 0) + (s._sum.qty ?? 0));
  }
  const report = buildCampaignFromApi({ periodStart: range.from, periodEnd: range.to, listings, ads, traffic, salesByItem });
  const endeAt = stichtag ?? new Date(range.endsAt.getTime() - 1);
  const rows = report.rows
    .filter((r) => r.adImpressions > 0 || r.adClicks > 0 || r.adSold > 0 || r.organicSold > 0 || r.organicImpressions > 0 || r.adFees > 0)
    .map((r) => {
      const art = articleOf.get(r.itemId);
      // Privatverkäufe (Chris, 23.12.2026) laufen ohne Artikelbezug mit: so greift keine artikelbezogene Auswertung nach ihnen.
      const privat = !!r.title && istPrivatTitel(r.title);
      return {
        itemId: r.itemId,
        articleId: privat ? null : (art?.id ?? null),
        title: r.title || art?.nameRaw || null,
        price: r.price,
        adImpressions: r.adImpressions,
        adClicks: r.adClicks,
        adSold: r.adSold,
        organicSold: r.organicSold,
        organicImpressions: r.organicImpressions,
        adRevenue: r.adRevenue,
        adFees: r.adFees,
        rate: art ? rateAt(history.get(art.id), endeAt) : null,
      };
    });
  return rows;
}

/** Eine Woche über die drei eBay-Quellen holen und speichern. Wirft bei Fehlern (der Aufrufer meldet sie). */
async function fetchAndSaveWeek(
  prisma: PrismaClient,
  token: string,
  listings: EbayListing[],
  weekStart: string,
  fetchFn: typeof fetch,
  now: Date,
  sleep?: (ms: number) => Promise<void>,
): Promise<void> {
  const range = weekRange(weekStart);
  const rows = await holeZeilen(prisma, token, listings, range, fetchFn, sleep);
  // Privatverkäufe (nicht Sammelkarten) zählen nicht in die Wochensummen, Zahl der Angebote und Satzspanne; ihre Zeilen bleiben für die Seite „Sonstige Artikel“.
  const zaehlend = rows.filter((r) => !(r.title && istPrivatTitel(r.title)));
  const totals: WeekStats = sumStats(zaehlend);
  const rates = setRateStats(zaehlend);
  await prisma.adWeek.deleteMany({ where: { weekStart: range.from } });
  const created = await prisma.adWeek.create({
    data: {
      weekStart: range.from,
      weekEnd: range.to,
      fetchedAt: now,
      offers: zaehlend.length,
      ...totals,
      rateMin: rates.min,
      rateMax: rates.max,
      rateAvg: rates.avg,
    },
  });
  for (let i = 0; i < rows.length; i += CHUNK) {
    await prisma.adWeekRow.createMany({ data: rows.slice(i, i + CHUNK).map((r) => ({ ...r, weekId: created.id })) });
  }
  const review = await computeWeekReview(prisma, weekStart);
  if (review) await prisma.adWeek.update({ where: { id: created.id }, data: { review: JSON.stringify(review) } });
}

export interface WeekSyncResult {
  ok: boolean;
  error?: string;
  /** Montage der gespeicherten Wochen. */
  saved: string[];
  state: WeekSyncState;
}

/** Holt die genannten Wochen (Vorgabe: alle fehlenden, älteste zuerst). Wirft nie; bei einem Fehler bleiben die schon gespeicherten Wochen und der Rest folgt beim nächsten Lauf. */
export async function runWeekSync(
  prisma: PrismaClient,
  fetchFn: typeof fetch = fetch,
  now: Date = new Date(),
  sleep?: (ms: number) => Promise<void>,
  weeks?: string[],
): Promise<WeekSyncResult> {
  const before = await loadWeekSync(prisma);
  let state: WeekSyncState = { ...before, lastAttemptAt: now.toISOString() };
  const saved: string[] = [];
  // Einmalig: alte Wochen- und Berichtssummen ohne Privatangebote neu rechnen (Chris, 23.12.2026); ein Fehler hier darf den Abruf nie stoppen.
  await bereinigePrivatAnzeigen(prisma).catch(() => null);
  try {
    const have = (await prisma.adWeek.findMany({ select: { weekStart: true } })).map((w) => w.weekStart.toISOString().slice(0, 10));
    const todo = weeks ?? missingWeekStarts(now, have);
    if (todo.length === 0) {
      await saveWeekSync(prisma, { ...state, lastError: null });
      return { ok: true, saved, state: { ...state, lastError: null } };
    }
    const token = await getAccessToken(prisma, fetchFn, now);
    const listings = await fetchActiveListings(token, fetchFn);
    for (const w of todo) {
      await fetchAndSaveWeek(prisma, token, listings, w, fetchFn, now, sleep);
      saved.push(w);
      state = { ...state, lastOkAt: now.toISOString(), lastError: null, lastWeek: w };
      await saveWeekSync(prisma, state);
    }
    return { ok: true, saved, state };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unbekannter Fehler beim Abruf der Wochenzahlen.";
    state = { ...state, lastError: error };
    await saveWeekSync(prisma, state);
    return { ok: false, error, saved, state };
  }
}

const LAUFEND_KEY = "ebay.adsWeekRunning";

/** Die laufende Woche (Montag bis gestern), einmal täglich nachts geholt; nur für die Anzeige im Anzeigen-Verlauf, nie Grundlage von Wochenliste, Regel oder Test. */
export interface LaufendeWoche {
  /** Montag (YYYY-MM-DD) der laufenden Woche. */
  weekStart: string;
  /** Letzter Tag der Zahlen (gestern, YYYY-MM-DD). */
  bis: string;
  fetchedAt: string;
  rows: Awaited<ReturnType<typeof holeZeilen>>;
}

export async function loadLaufendeWoche(prisma: PrismaClient): Promise<LaufendeWoche | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: LAUFEND_KEY } });
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as LaufendeWoche;
    return v && typeof v.weekStart === "string" && typeof v.bis === "string" && Array.isArray(v.rows) ? v : null;
  } catch {
    return null;
  }
}

/** Holt Montag bis gestern der laufenden Woche, wenn heute nicht Montag ist und der Stand älter als `maxAlterMin` Minuten ist (nachts 12 Stunden, beim Öffnen eines Artikels 60 Minuten). Wirft nie. */
export async function runLaufendeWoche(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date(), sleep?: (ms: number) => Promise<void>, maxAlterMin = 720): Promise<boolean> {
  try {
    const heute = dayKey(now.toISOString());
    const start = weekStartKey(heute);
    if (start === heute) return false;
    const alt = await loadLaufendeWoche(prisma);
    const bis = addDays(heute, -1);
    if (alt && alt.weekStart === start && alt.bis === bis && now.getTime() - new Date(alt.fetchedAt).getTime() < maxAlterMin * 60_000) return false;
    const token = await getAccessToken(prisma, fetchFn, now);
    const listings = await fetchActiveListings(token, fetchFn);
    const zeitraum = { from: new Date(`${start}T12:00:00Z`), to: new Date(`${bis}T12:00:00Z`), startsAt: startOfBerlinDay(start), endsAt: startOfBerlinDay(heute) };
    const rows = await holeZeilen(prisma, token, listings, zeitraum, fetchFn, sleep, now);
    const value = JSON.stringify({ weekStart: start, bis, fetchedAt: now.toISOString(), rows } satisfies LaufendeWoche);
    await prisma.appSetting.upsert({ where: { key: LAUFEND_KEY }, create: { key: LAUFEND_KEY, value }, update: { value } });
    return true;
  } catch {
    return false;
  }
}

const RUNNING_KEY = Symbol.for("lec.adsWeeks.runningSince");
type RunningHolder = { [RUNNING_KEY]?: string | null };

/** Stündlicher Takt: holt die fehlenden Wochen, wenn verbunden, im Nachtfenster und nicht gerade der tägliche Abruf läuft. */
export async function runWeekSyncIfDue(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date(), sleep?: (ms: number) => Promise<void>): Promise<WeekSyncResult | null> {
  const g = globalThis as RunningHolder;
  if (g[RUNNING_KEY] || adsSyncRunningSince()) return null;
  if (!(await isEbayConnected(prisma, now))) return null;
  const have = (await prisma.adWeek.findMany({ select: { weekStart: true } })).map((w) => w.weekStart.toISOString().slice(0, 10));
  const plan = weekSyncPlan(await loadWeekSync(prisma), have, true, now);
  const { hour } = berlinDayAndHour(now);
  if (plan.length === 0) {
    if (hour < WEEK_SYNC_NIGHT_FROM || hour > WEEK_SYNC_NIGHT_TO) return null;
    g[RUNNING_KEY] = new Date().toISOString();
    try {
      await runLaufendeWoche(prisma, fetchFn, now, sleep);
    } finally {
      g[RUNNING_KEY] = null;
    }
    return null;
  }
  g[RUNNING_KEY] = new Date().toISOString();
  try {
    const res = await runWeekSync(prisma, fetchFn, now, sleep, plan);
    if (res.ok) await runLaufendeWoche(prisma, fetchFn, now, sleep);
    return res;
  } finally {
    g[RUNNING_KEY] = null;
  }
}
