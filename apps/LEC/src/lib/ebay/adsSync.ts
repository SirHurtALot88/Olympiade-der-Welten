import type { PrismaClient } from "@prisma/client";
import { berlinDayAndHour } from "../dailyRun";
import { dayKey } from "../orders/days";
import { saveAdSnapshot } from "../ads/snapshot";
import { applyCampaignReport, planCampaignReport } from "../traffic/campaignApply";
import { CAMPAIGN_MIN_DAYS, campaignDays, summarizeCampaign, type CampaignReport } from "../traffic/campaign";
import { fetchTraffic } from "./analytics";
import { buildCampaignFromApi } from "./campaignFromApi";
import { istPrivatTitel } from "../sonstiges/regel";
import { loadEbayCredentials, statusOf } from "./credentials";
import { fetchAdListingReport, type AdListingRow, type ReportDiag } from "./marketing";
import { EbayError, getAccessToken } from "./oauth";
import { fetchActiveListings, type EbayListing } from "./trading";

/**
 * Automatischer Abruf der Kampagnenzahlen ueber die eBay-Schnittstelle (P8b, Chris 05.12.2026): „Das soll ja ueber die
 * eBay-Anbindung dann gehen, damit ich das nicht machen muss.“ Nur wenn LEC mit eBay verbunden ist. Zwei Abrufe:
 *  - Artikelzahlen (Chris 12.12.2026: „hier sollten wir nur noch die Anzeigen direkt aus eBay nutzen ... einmal pro Tag dann updaten“):
 *    taeglich nachts, 90 Tage (Traffic-Report und Anzeigenbericht), geschrieben wie ein voller CSV-Import (`applyCampaignReport`), aber
 *    OHNE Schnappschuss (sonst wuerde jeden Tag ein 90-Tage-Bericht den Verlauf und die Schritt-Regel der Anzeigen verfaelschen).
 *  - Schnappschuss fuer den Anzeigen-Test: alle 14 Tage, 14 Tage lang (`saveAdSnapshot`), unveraendert; der CSV-Weg bleibt als Rueckfall.
 * Stand und letzter Fehler liegen in AppSetting `ebay.adsSync`; ein Fehler laesst die alten Zahlen stehen.
 */

/** Neuer Schnappschuss (14 Tage), wenn der letzte erfolgreiche so viele Berliner Tage her ist. */
export const ADS_SYNC_INTERVAL_DAYS = 14;
/** Zeitraum der Artikelzahlen in Tagen. eBay-Doku: Analytics traffic_report und Anzeigenbericht erlauben bis zu 90 Tage (am ersten echten Lauf pruefen, siehe Rueckfall). */
export const ARTICLES_PERIOD_DAYS = 90;
/** Rueckfall, wenn eBay die 90 Tage mit 400 ablehnt: das groesste noch zulaessige (ab `CAMPAIGN_MIN_DAYS` werden die Artikelzahlen geschrieben). */
export const ARTICLES_FALLBACK_DAYS = CAMPAIGN_MIN_DAYS;
/** Nachtfenster (Berliner Stunde, einschliesslich) fuer den taeglichen Abruf; zwischen 6 und 9 Uhr laeuft nie ein Abruf (Chris). */
export const ADS_SYNC_NIGHT_FROM = 1;
export const ADS_SYNC_NIGHT_TO = 5;
export const ADS_SYNC_QUIET_FROM = 6;
export const ADS_SYNC_QUIET_TO = 8;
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
  /** Der letzte Abruf hat die Artikel-Zahlen wie ein voller CSV-Import geschrieben (Zeitraum ab 60 Tagen). */
  appliedToArticles: boolean;
  /** Taeglicher Abruf der Artikelzahlen: letzter Erfolg, Zeitraum und Laenge in Tagen. */
  articlesOkAt: string | null;
  articlesPeriodStart: string | null;
  articlesPeriodEnd: string | null;
  articlesDays: number | null;
  /** Technik des letzten Berichts: verfuegbare und angefragte Kennzahlen, Kopfzeile der Datei. */
  diag?: ReportDiag | null;
}

export const EMPTY_ADS_SYNC: AdsSyncState = {
  lastAttemptAt: null,
  lastOkAt: null,
  lastError: null,
  periodStart: null,
  periodEnd: null,
  summary: null,
  snapshotId: null,
  appliedToArticles: false,
  articlesOkAt: null,
  articlesPeriodStart: null,
  articlesPeriodEnd: null,
  articlesDays: null,
};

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
    summary: sum
      ? {
          rows: n(sum.rows),
          adImpressions: n(sum.adImpressions),
          adClicks: n(sum.adClicks),
          adSold: n(sum.adSold),
          organicSold: n(sum.organicSold),
          adRevenue: n(sum.adRevenue),
          adFees: n(sum.adFees),
        }
      : null,
    snapshotId: s(r.snapshotId),
    appliedToArticles: r.appliedToArticles === true,
    articlesOkAt: s(r.articlesOkAt),
    articlesPeriodStart: s(r.articlesPeriodStart),
    articlesPeriodEnd: s(r.articlesPeriodEnd),
    articlesDays: typeof r.articlesDays === "number" && Number.isFinite(r.articlesDays) ? r.articlesDays : null,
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
  await prisma.appSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value },
    update: { value },
  });
}

const berlinDayDiff = (a: string, b: string) => Math.round((Date.parse(`${dayKey(b)}T12:00:00Z`) - Date.parse(`${dayKey(a)}T12:00:00Z`)) / DAY_MS);

/** Schnappschuss (14 Tage) faellig: verbunden, letzter erfolgreicher mindestens 14 Berliner Tage her (oder nie), und nach einem Fehler erst nach der Wartezeit. */
export function adsSyncDue(state: AdsSyncState, connected: boolean, now: Date): boolean {
  if (!connected) return false;
  if (state.lastAttemptAt && now.getTime() - new Date(state.lastAttemptAt).getTime() < ADS_SYNC_RETRY_HOURS * 3_600_000 && state.lastError) return false;
  if (!state.lastOkAt) return true;
  return berlinDayDiff(state.lastOkAt, now.toISOString()) >= ADS_SYNC_INTERVAL_DAYS;
}

export interface AdsSyncPlan {
  /** Artikelzahlen (90 Tage) holen und schreiben. */
  articles: boolean;
  /** 14-Tage-Schnappschuss fuer den Anzeigen-Test anlegen. */
  snapshot: boolean;
}

/**
 * Was jetzt zu holen ist, oder `null`. Taeglich einmal nachts (Berliner Stunde 1 bis 5), nie zwischen 6 und 9 Uhr; die Artikelzahlen sind
 * faellig, wenn heute noch kein Erfolg war. Noch nie abgerufen oder nach einem Fehler (nach der Wartezeit) darf auch ausserhalb des Nachtfensters
 * (aber nie 6 bis 9 Uhr) abgerufen werden, damit ein Fehler nicht bis zur naechsten Nacht liegen bleibt.
 */
export function adsSyncPlan(state: AdsSyncState, connected: boolean, now: Date): AdsSyncPlan | null {
  if (!connected) return null;
  const { hour } = berlinDayAndHour(now);
  if (hour >= ADS_SYNC_QUIET_FROM && hour <= ADS_SYNC_QUIET_TO) return null;
  if (state.lastError && state.lastAttemptAt && now.getTime() - new Date(state.lastAttemptAt).getTime() < ADS_SYNC_RETRY_HOURS * 3_600_000) return null;
  const night = hour >= ADS_SYNC_NIGHT_FROM && hour <= ADS_SYNC_NIGHT_TO;
  const articlesPending = !state.articlesOkAt || berlinDayDiff(state.articlesOkAt, now.toISOString()) >= 1;
  const articles = articlesPending && (night || !state.articlesOkAt || !!state.lastError);
  const snapshot = adsSyncDue(state, true, now) && (night || !state.lastOkAt || !!state.lastError);
  return articles || snapshot ? { articles, snapshot } : null;
}

/** Zeitraum: die letzten `days` Tage, Ende gestern (Berliner Tag), beide Tage 12:00 UTC wie beim CSV-Import. */
export function adsSyncPeriod(now: Date, days: number = ADS_SYNC_PERIOD_DAYS): { from: Date; to: Date } {
  const today = new Date(`${dayKey(now.toISOString())}T12:00:00Z`);
  const to = new Date(today.getTime() - DAY_MS);
  return { from: new Date(to.getTime() - (days - 1) * DAY_MS), to };
}

export interface CsvComparisonLine {
  label: string;
  api: number;
  csv: number;
  /** Abweichung in Prozent des CSV-Werts; null, wenn der CSV-Wert 0 ist. */
  diffPct: number | null;
}

/** Gegenueberstellung der Gesamtzahlen API gegen einen CSV-Schnappschuss desselben Zeitraums (T3-Erfolgskriterium). */
export function compareWithCsv(
  api: AdsSyncSummary,
  csv: {
    adImpressions: number;
    adClicks: number;
    adSold: number;
    organicSold: number;
    adRevenue: number;
    adFees: number;
  },
): CsvComparisonLine[] {
  const line = (label: string, a: number, c: number): CsvComparisonLine => ({
    label,
    api: a,
    csv: c,
    diffPct: c === 0 ? null : Math.round(((a - c) / c) * 1000) / 10,
  });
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
    where: {
      periodStart: new Date(state.periodStart),
      periodEnd: new Date(state.periodEnd),
      ...(state.snapshotId ? { id: { not: state.snapshotId } } : {}),
    },
    orderBy: { importedAt: "desc" },
  });
  if (!other) return null;
  return {
    lines: compareWithCsv(state.summary, other),
    importedAt: other.importedAt.toISOString(),
  };
}

const sumOf = (report: CampaignReport): AdsSyncSummary => {
  const s = summarizeCampaign(report);
  return {
    rows: report.rows.length,
    adImpressions: s.adImpressions,
    adClicks: s.adClicks,
    adSold: s.adSold,
    organicSold: s.organicSold,
    adRevenue: s.adRevenue,
    adFees: s.adFees,
  };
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

/** Ein Bericht aus den drei eBay-Quellen fuer einen Zeitraum (Anzeigenbericht, Traffic, eigene Verkaeufe); prueft die Plausibilitaet. */
async function buildApiReport(
  prisma: PrismaClient,
  token: string,
  listings: EbayListing[],
  from: Date,
  to: Date,
  before: AdsSyncState,
  diag: ReportDiag,
  fetchFn: typeof fetch,
  sleep?: (ms: number) => Promise<void>,
): Promise<CampaignReport> {
  const ads: AdListingRow[] = await fetchAdListingReport(token, from, to, fetchFn, sleep ? { sleep, diag } : { diag });
  // Plausibel? Verkaeufe ueber Anzeigen ohne jeden Umsatz und ohne Gebuehr heisst: Spalten nicht erkannt. Dann nichts speichern.
  const adSold = ads.reduce((a, r) => a + r.sold, 0);
  if (adSold > 0 && ads.every((r) => r.revenue === 0 && r.fees === 0)) {
    // Ein frueherer Abruf mit demselben Fehler (08.12.2026: Umsatz und Gebuehr 0) faellt mit weg, damit keine Vorschlaege darauf beruhen.
    if (before.snapshotId) {
      const old = await prisma.adReport.findUnique({
        where: { id: before.snapshotId },
      });
      if (old && old.adSold > 0 && old.adRevenue === 0 && old.adFees === 0) await prisma.adReport.delete({ where: { id: old.id } });
    }
    throw new EbayError(
      `Der Anzeigenbericht hat ${adSold} Verkäufe, aber weder Umsatz noch Gebühr; nichts gespeichert. Spalten: ${diag.header || "?"}. Angefragt: ${diag.requested.join(", ")}. Bei eBay verfügbar: ${diag.available?.join(", ") ?? "nicht lesbar"}.`,
    );
  }
  // Traffic fuer alle aktiven Angebote und alle mit Anzeigenzahlen.
  const traffic = await fetchTraffic(token, [...listings.map((l) => l.itemId), ...ads.map((a) => a.itemId)], from, to, fetchFn);
  // Eigene Verkaeufe im Zeitraum je eBay-Artikelnummer (Tagesgrenzen grob: 12:00 UTC +- 12 Stunden).
  const sold = await prisma.sale.groupBy({
    by: ["articleId"],
    where: {
      soldAt: {
        gte: new Date(from.getTime() - 12 * 3_600_000),
        lt: new Date(to.getTime() + 12 * 3_600_000),
      },
    },
    _sum: { qty: true },
  });
  const arts = await prisma.article.findMany({
    where: { ebayItemId: { not: null } },
    select: { id: true, ebayItemId: true },
  });
  const itemOf = new Map(arts.map((a) => [a.id, a.ebayItemId as string]));
  const salesByItem = new Map<string, number>();
  for (const s of sold) {
    const item = itemOf.get(s.articleId);
    if (item) salesByItem.set(item, (salesByItem.get(item) ?? 0) + (s._sum.qty ?? 0));
  }
  const report = buildCampaignFromApi({
    periodStart: from,
    periodEnd: to,
    listings,
    ads,
    traffic,
    salesByItem,
  });
  // Privatverkäufe (Chris, 23.12.2026: nicht Sammelkarten) zählen nicht in die Anzeigen-Auswertung und den ROAS des Gewerbes.
  report.rows = report.rows.filter((r) => !(r.title && istPrivatTitel(r.title)));
  if (report.rows.length === 0) throw new EbayError("eBay hat keine Angebote geliefert; es wurde nichts gespeichert.");
  return report;
}

/**
 * Holt die Zahlen und speichert Stand oder Fehler. Wirft nie; das Ergebnis sagt, ob es geklappt hat. `what` sagt, was geholt wird
 * (Vorgabe beides, wie der Knopf in den Einstellungen): `articles` die 90-Tage-Artikelzahlen, `snapshot` den 14-Tage-Schnappschuss.
 * Klappt der Schnappschuss und scheitern danach die Artikelzahlen, bleibt der Schnappschuss-Stand gespeichert, der Fehler wird gemeldet.
 */
export async function runAdsSync(
  prisma: PrismaClient,
  fetchFn: typeof fetch = fetch,
  now: Date = new Date(),
  sleep?: (ms: number) => Promise<void>,
  what: AdsSyncPlan = { articles: true, snapshot: true },
): Promise<AdsSyncResult> {
  const before = await loadAdsSync(prisma);
  let attempt: AdsSyncState = { ...before, lastAttemptAt: now.toISOString() };
  try {
    const token = await getAccessToken(prisma, fetchFn, now);
    const listings = await fetchActiveListings(token, fetchFn);
    const diag: ReportDiag = {
      available: null,
      requested: [],
      header: "",
      rows: 0,
    };
    attempt.diag = diag;

    // Ein Fehler beim Schnappschuss haelt die Artikelzahlen nicht auf: er wird nach dem zweiten Abruf gemeldet.
    let snapshotError: unknown = null;
    if (what.snapshot) {
      try {
        const { from, to } = adsSyncPeriod(now);
        const report = await buildApiReport(prisma, token, listings, from, to, before, diag, fetchFn, sleep);
        let snapshotId: string | null;
        // Gibt es fuer denselben Zeitraum schon einen anderen Schnappschuss (CSV), bleibt er: daran messen wir T3.
        const existing = await prisma.adReport.findFirst({
          where: { periodStart: from, periodEnd: to },
        });
        if (existing && existing.id !== before.snapshotId) {
          snapshotId = null;
        } else {
          const w = await planCampaignReport(prisma, report, now);
          snapshotId = await saveAdSnapshot(prisma, report, new Map(w.matches.map((m) => [m.row.itemId, m.articles[0].id])), now);
        }
        attempt = {
          ...attempt,
          lastOkAt: now.toISOString(),
          lastError: null,
          periodStart: from.toISOString(),
          periodEnd: to.toISOString(),
          summary: sumOf(report),
          snapshotId,
        };
        await saveAdsSync(prisma, attempt);
      } catch (e) {
        snapshotError = e;
      }
    }

    if (what.articles) {
      // 90 Tage; lehnt eBay den langen Zeitraum mit 400 ab, einmal mit dem Rueckfall (60 Tage) erneut.
      const steps = ARTICLES_FALLBACK_DAYS < ARTICLES_PERIOD_DAYS ? [ARTICLES_PERIOD_DAYS, ARTICLES_FALLBACK_DAYS] : [ARTICLES_PERIOD_DAYS];
      let report: CampaignReport | null = null;
      for (const [i, d] of steps.entries()) {
        const { from, to } = adsSyncPeriod(now, d);
        try {
          report = await buildApiReport(prisma, token, listings, from, to, before, diag, fetchFn, sleep);
          break;
        } catch (e) {
          if (i < steps.length - 1 && e instanceof EbayError && e.status === 400) continue;
          throw e;
        }
      }
      if (!report) throw new EbayError("Die Artikelzahlen konnten nicht abgerufen werden.");
      const days = campaignDays(report) ?? ARTICLES_PERIOD_DAYS;
      if (days < CAMPAIGN_MIN_DAYS) throw new EbayError(`Der Zeitraum der Artikelzahlen ist mit ${days} Tagen zu kurz (mindestens ${CAMPAIGN_MIN_DAYS}); nichts gespeichert.`);
      // Wie ein voller CSV-Import, aber ohne Schnappschuss und ohne Rueckgaengig-Protokoll; neuere (CSV-)Zahlen bleiben stehen.
      await applyCampaignReport(prisma, report, now, { fromApi: true });
      attempt = {
        ...attempt,
        lastError: null,
        appliedToArticles: true,
        articlesOkAt: now.toISOString(),
        articlesPeriodStart: report.periodStart?.toISOString() ?? null,
        articlesPeriodEnd: report.periodEnd?.toISOString() ?? null,
        articlesDays: days,
        ...(what.snapshot ? {} : { summary: attempt.summary }),
      };
      await saveAdsSync(prisma, attempt);
    }
    if (snapshotError) throw snapshotError;
    return { ok: true, state: attempt };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unbekannter Fehler beim Abruf der Anzeigenzahlen.";
    // Ein als fehlerhaft erkannter alter Schnappschuss wurde evtl. gerade geloescht: dann zeigt der Stand nicht mehr auf ihn.
    const gone = attempt.snapshotId ? !(await prisma.adReport.findUnique({ where: { id: attempt.snapshotId }, select: { id: true } }).catch(() => ({ id: "?" }))) : false;
    const state: AdsSyncState = { ...attempt, snapshotId: gone ? null : attempt.snapshotId, lastError: error };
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
export async function runAdsSyncExclusive(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date(), sleep?: (ms: number) => Promise<void>, what?: AdsSyncPlan): Promise<AdsSyncResult | null> {
  const g = globalThis as RunningHolder;
  if (g[RUNNING_KEY]) return null;
  g[RUNNING_KEY] = new Date().toISOString();
  try {
    return await runAdsSync(prisma, fetchFn, now, sleep, what);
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

/** Stuendlicher Takt: ruft ab, was laut `adsSyncPlan` faellig ist (Artikelzahlen taeglich nachts, Schnappschuss alle 14 Tage). */
export async function runAdsSyncIfDue(prisma: PrismaClient, fetchFn: typeof fetch = fetch, now: Date = new Date()): Promise<AdsSyncResult | null> {
  if (!(await isEbayConnected(prisma, now))) return null;
  const plan = adsSyncPlan(await loadAdsSync(prisma), true, now);
  if (!plan) return null;
  return runAdsSyncExclusive(prisma, fetchFn, now, undefined, plan);
}
