import type { PrismaClient } from "@prisma/client";
import { dayKey } from "../orders/days";
import { saveAdSnapshot } from "../ads/snapshot";
import { applyCampaignReport, planCampaignReport } from "../traffic/campaignApply";
import { CAMPAIGN_MIN_DAYS, campaignDays, summarizeCampaign, type CampaignReport } from "../traffic/campaign";
import { fetchTraffic } from "./analytics";
import { buildCampaignFromApi } from "./campaignFromApi";
import { loadEbayCredentials, statusOf } from "./credentials";
import { fetchAdListingReport, type ReportDiag } from "./marketing";
import { EbayError, getAccessToken } from "./oauth";
import { fetchActiveListings } from "./trading";

/**
 * Automatischer Abruf der Kampagnenzahlen ueber die eBay-Schnittstelle (P8b, Chris 05.12.2026): „Das soll ja ueber die
 * eBay-Anbindung dann gehen, damit ich das nicht machen muss.“ Alle 14 Tage, nur wenn LEC mit eBay verbunden ist.
 * Das Ergebnis ist derselbe Schnappschuss wie beim CSV-Import (`saveAdSnapshot`); der CSV-Weg bleibt als Rueckfall.
 * Stand und letzter Fehler liegen in AppSetting `ebay.adsSync`.
 */

/** Neuer Abruf, wenn der letzte erfolgreiche so lange her ist. */
export const ADS_SYNC_INTERVAL_DAYS = 14;
/** Nach einem Fehler fruehestens nach so vielen Stunden wieder versuchen (Tageslimit der Traffic-Abrufe schonen). */
export const ADS_SYNC_RETRY_HOURS = 6;
/** Laenge des abgerufenen Zeitraums in Tagen (Ende gestern). */
export const ADS_SYNC_PERIOD_DAYS = 14;

const KEY = "ebay.adsSync";
const DAY_MS = 86_400_000;

export interface AdsSyncSummary {
  rows: number;
  adImpressions: number;
  adClicks: number;
  adSold: number;
  organicSold: number;
  adRevenue: number;
  adFees: number;
}

export interface AdsSyncState {
  lastAttemptAt: string | null;
  lastOkAt: string | null;
  lastError: string | null;
  /** Zeitraum des letzten erfolgreichen Abrufs (ISO). */
  periodStart: string | null;
  periodEnd: string | null;
  summary: AdsSyncSummary | null;
  /** ID des Schnappschusses, den der Abruf angelegt hat (null: es gab schon einen CSV-Schnappschuss, der blieb). */
  snapshotId: string | null;
  /** Der Abruf hat die Artikel-Zahlen wie ein voller CSV-Import geschrieben (Zeitraum ab 60 Tagen). */
  appliedToArticles: boolean;
  /** Technik des letzten Berichts: verfuegbare und angefragte Kennzahlen, Kopfzeile der Datei. */
  diag?: ReportDiag | null;
}

export const EMPTY_ADS_SYNC: AdsSyncState = { lastAttemptAt: null, lastOkAt: null, lastError: null, periodStart: null, periodEnd: null, summary: null, snapshotId: null, appliedToArticles: false };

export function cleanAdsSync(raw: unknown): AdsSyncState {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const s = (v: unknown) => (typeof v === "string" && v ? v : null);
  const sum = r.summary && typeof r.summary === "object" ? (r.summary as Record<string, unknown>) : null;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  return {
    lastAttemptAt: s(r.lastAttemptAt),
    lastOkAt: s(r.lastOkAt),
    lastError: s(r.lastError),
    periodStart: s(r.periodStart),
    periodEnd: s(r.periodEnd),
    summary: sum ? { rows: n(sum.rows), adImpressions: n(sum.adImpressions), adClicks: n(sum.adClicks), adSold: n(sum.adSold), organicSold: n(sum.organicSold), adRevenue: n(sum.adRevenue), adFees: n(sum.adFees) } : null,
    snapshotId: s(r.snapshotId),
    appliedToArticles: r.appliedToArticles === true,
    diag:
      r.diag && typeof r.diag === "object"
        ? {
            available: Array.isArray((r.diag as Record<string, unknown>).available) ? ((r.diag as Record<string, unknown>).available as unknown[]).map(String) : null,
            requested: Array.isArray((r.diag as Record<string, unknown>).requested) ? ((r.diag as Record<string, unknown>).requested as unknown[]).map(String) : [],
            header: String((r.diag as Record<string, unknown>).header ?? ""),
            rows: n((r.diag as Record<string, unknown>).rows),
          }
        : null,
  };
}

export async function loadAdsSync(prisma: PrismaClient): Promise<AdsSyncState> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return EMPTY_ADS_SYNC;
  try {
    return cleanAdsSync(JSON.parse(row.value));
  } catch {
    return EMPTY_ADS_SYNC;
  }
}

async function saveAdsSync(prisma: PrismaClient, s: AdsSyncState): Promise<void> {
  const value = JSON.stringify(s);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Faellig: verbunden, letzter erfolgreicher Abruf mindestens 14 Tage her (oder nie), und nach einem Fehler erst nach der Wartezeit. */
export function adsSyncDue(state: AdsSyncState, connected: boolean, now: Date): boolean {
  if (!connected) return false;
  if (state.lastAttemptAt && now.getTime() - new Date(state.lastAttemptAt).getTime() < ADS_SYNC_RETRY_HOURS * 3_600_000 && state.lastError) return false;
  if (!state.lastOkAt) return true;
  return now.getTime() - new Date(state.lastOkAt).getTime() >= ADS_SYNC_INTERVAL_DAYS * DAY_MS;
}

/** Zeitraum: die letzten 14 Tage, Ende gestern (Berliner Tag), beide Tage 12:00 UTC wie beim CSV-Import. */
export function adsSyncPeriod(now: Date): { from: Date; to: Date } {
  const today = new Date(`${dayKey(now.toISOString())}T12:00:00Z`);
  const to = new Date(today.getTime() - DAY_MS);
  return { from: new Date(to.getTime() - (ADS_SYNC_PERIOD_DAYS - 1) * DAY_MS), to };
}

export interface CsvComparisonLine {
  label: string;
  api: number;
  csv: number;
  /** Abweichung in Prozent des CSV-Werts; null, wenn der CSV-Wert 0 ist. */
  diffPct: number | null;
}

/** Gegenueberstellung der Gesamtzahlen API gegen einen CSV-Schnappschuss desselben Zeitraums (T3-Erfolgskriterium). */
export function compareWithCsv(api: AdsSyncSummary, csv: { adImpressions: number; adClicks: number; adSold: number; organicSold: number; adRevenue: number; adFees: number }): CsvComparisonLine[] {
  const line = (label: string, a: number, c: number): CsvComparisonLine => ({ label, api: a, csv: c, diffPct: c === 0 ? null : Math.round(((a - c) / c) * 1000) / 10 });
  return [
    line("Anzeigen-Impressionen", api.adImpressions, csv.adImpressions),
    line("Anzeigen-Klicks", api.adClicks, csv.adClicks),
    line("Anzeigenverkäufe", api.adSold, csv.adSold),
    line("Organische Verkäufe", api.organicSold, csv.organicSold),
    line("Anzeigenumsatz", api.adRevenue, csv.adRevenue),
    line("Anzeigengebühr", api.adFees, csv.adFees),
  ];
}

/** Zusammenfassung des Abrufs gegen einen anderen Schnappschuss (CSV) mit gleichem Zeitraum; null, wenn es keinen gibt. */
export async function loadCsvComparison(prisma: PrismaClient, state: AdsSyncState): Promise<{ lines: CsvComparisonLine[]; importedAt: string } | null> {
  if (!state.summary || !state.periodStart || !state.periodEnd) return null;
  const other = await prisma.adReport.findFirst({
    where: { periodStart: new Date(state.periodStart), periodEnd: new Date(state.periodEnd), ...(state.snapshotId ? { id: { not: state.snapshotId } } : {}) },
    orderBy: { importedAt: "desc" },
  });
  if (!other) return null;
  return { lines: compareWithCsv(state.summary, other), importedAt: other.importedAt.toISOString() };
}

const sumOf = (report: CampaignReport): AdsSyncSummary => {
  const s = summarizeCampaign(report);
  return { rows: report.rows.length, adImpressions: s.adImpressions, adClicks: s.adClicks, adSold: s.adSold, organicSold: s.organicSold, adRevenue: s.adRevenue, adFees: s.adFees };
};

export interface AdsSyncResult {
  ok: boolean;
  error?: string;
  state: AdsSyncState;
}

/** Ob LEC mit eBay verbunden ist (Schluessel da und Anmeldung gueltig). */
export async function isEbayConnected(prisma: PrismaClient, now: Date = new Date()): Promise<boolean> {
  return statusOf(await loadEbayCredentials(prisma), now).state === "verbunden";
}

/** Holt die Zahlen, baut den Schnappschuss und speichert Stand oder Fehler. Wirft nie; das Ergebnis sagt, ob es geklappt hat. */
export async function runAdsSync(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date(), sleep?: (ms: number) => Promise<void>): Promise<AdsSyncResult> {
  const before = await loadAdsSync(prisma);
  const attempt: AdsSyncState = { ...before, lastAttemptAt: now.toISOString() };
  try {
    const token = await getAccessToken(prisma, fetchFn, now);
    const { from, to } = adsSyncPeriod(now);
    const listings = await fetchActiveListings(token, fetchFn);
    const diag: ReportDiag = { available: null, requested: [], header: "", rows: 0 };
    attempt.diag = diag;
    const ads = await fetchAdListingReport(token, from, to, fetchFn, sleep ? { sleep, diag } : { diag });
    // Plausibel? Verkaeufe ueber Anzeigen ohne jeden Umsatz und ohne Gebuehr heisst: Spalten nicht erkannt. Dann nichts speichern.
    const adSold = ads.reduce((a, r) => a + r.sold, 0);
    if (adSold > 0 && ads.every((r) => r.revenue === 0 && r.fees === 0)) {
      // Ein frueherer Abruf mit demselben Fehler (08.12.2026: Umsatz und Gebuehr 0) faellt mit weg, damit keine Vorschlaege darauf beruhen.
      if (before.snapshotId) {
        const old = await prisma.adReport.findUnique({ where: { id: before.snapshotId } });
        if (old && old.adSold > 0 && old.adRevenue === 0 && old.adFees === 0) {
          await prisma.adReport.delete({ where: { id: old.id } });
          attempt.snapshotId = null;
        }
      }
      throw new EbayError(
        `Der Anzeigenbericht hat ${adSold} Verkäufe, aber weder Umsatz noch Gebühr; nichts gespeichert. Spalten: ${diag.header || "?"}. Angefragt: ${diag.requested.join(", ")}. Bei eBay verfügbar: ${diag.available?.join(", ") ?? "nicht lesbar"}.`
      );
    }
    // Traffic fuer alle aktiven Angebote und alle mit Anzeigenzahlen.
    const traffic = await fetchTraffic(token, [...listings.map((l) => l.itemId), ...ads.map((a) => a.itemId)], from, to, fetchFn);
    // Eigene Verkaeufe im Zeitraum je eBay-Artikelnummer (Tagesgrenzen grob: 12:00 UTC +- 12 Stunden).
    const sold = await prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: new Date(from.getTime() - 12 * 3_600_000), lt: new Date(to.getTime() + 12 * 3_600_000) } }, _sum: { qty: true } });
    const arts = await prisma.article.findMany({ where: { ebayItemId: { not: null } }, select: { id: true, ebayItemId: true } });
    const itemOf = new Map(arts.map((a) => [a.id, a.ebayItemId as string]));
    const salesByItem = new Map<string, number>();
    for (const s of sold) {
      const item = itemOf.get(s.articleId);
      if (item) salesByItem.set(item, (salesByItem.get(item) ?? 0) + (s._sum.qty ?? 0));
    }
    const report = buildCampaignFromApi({ periodStart: from, periodEnd: to, listings, ads, traffic, salesByItem });
    if (report.rows.length === 0) throw new EbayError("eBay hat keine Angebote geliefert; es wurde nichts gespeichert.");

    const days = campaignDays(report) ?? ADS_SYNC_PERIOD_DAYS;
    let snapshotId: string | null = null;
    let applied = false;
    if (days >= CAMPAIGN_MIN_DAYS) {
      // Langer Zeitraum: wie ein voller CSV-Import (Artikel-Zahlen, beendete Angebote, Schnappschuss).
      await applyCampaignReport(prisma, report, now);
      applied = true;
      snapshotId = (await prisma.adReport.findFirst({ where: { periodStart: from, periodEnd: to }, orderBy: { importedAt: "desc" } }))?.id ?? null;
    } else {
      // Kurzer Zeitraum: nur der Schnappschuss, die Traffic-Zahlen im Sortiment bleiben (wie der Kurzbericht in P4).
      // Gibt es fuer denselben Zeitraum schon einen anderen Schnappschuss (CSV), bleibt er: daran messen wir T3.
      const existing = await prisma.adReport.findFirst({ where: { periodStart: from, periodEnd: to } });
      if (existing && existing.id !== before.snapshotId) {
        snapshotId = null;
      } else {
        const w = await planCampaignReport(prisma, report, now);
        snapshotId = await saveAdSnapshot(prisma, report, new Map(w.matches.map((m) => [m.row.itemId, m.articles[0].id])), now);
      }
    }
    const state: AdsSyncState = { ...attempt, lastOkAt: now.toISOString(), lastError: null, periodStart: from.toISOString(), periodEnd: to.toISOString(), summary: sumOf(report), snapshotId, appliedToArticles: applied };
    await saveAdsSync(prisma, state);
    return { ok: true, state };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unbekannter Fehler beim Abruf der Anzeigenzahlen.";
    const state: AdsSyncState = { ...attempt, lastError: error };
    await saveAdsSync(prisma, state);
    return { ok: false, error, state };
  }
}

/**
 * Laufender Abruf im Prozess (globalThis, damit Takt und Route dieselbe Sperre sehen). Der eBay-Bericht braucht oft mehrere Minuten;
 * der Knopf startet ihn deshalb im Hintergrund (Chris 08.12.2026: „Failed to fetch“ am Handy, nach 5 Minuten nicht fertig).
 */
const RUNNING_KEY = Symbol.for("lec.adsSync.runningSince");
type RunningHolder = { [RUNNING_KEY]?: string | null };
export function adsSyncRunningSince(): string | null {
  return (globalThis as RunningHolder)[RUNNING_KEY] ?? null;
}

/** Abruf mit Sperre: laeuft schon einer, wird kein zweiter gestartet (`null`). */
export async function runAdsSyncExclusive(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date(), sleep?: (ms: number) => Promise<void>): Promise<AdsSyncResult | null> {
  const g = globalThis as RunningHolder;
  if (g[RUNNING_KEY]) return null;
  g[RUNNING_KEY] = new Date().toISOString();
  try {
    return await runAdsSync(prisma, fetchFn, now, sleep);
  } finally {
    g[RUNNING_KEY] = null;
  }
}

/** Startet den Abruf im Hintergrund und kehrt sofort zurueck; `false`, wenn schon einer laeuft. */
export function startAdsSyncInBackground(prisma: PrismaClient): boolean {
  if (adsSyncRunningSince()) return false;
  void runAdsSyncExclusive(prisma).catch(() => undefined);
  return true;
}

/** Stuendlicher Takt: ruft ab, wenn verbunden und faellig. */
export async function runAdsSyncIfDue(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date()): Promise<AdsSyncResult | null> {
  if (!(await isEbayConnected(prisma, now))) return null;
  const state = await loadAdsSync(prisma);
  if (!adsSyncDue(state, true, now)) return null;
  return runAdsSyncExclusive(prisma, fetchFn, now);
}
