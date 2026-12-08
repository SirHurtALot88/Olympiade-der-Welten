import { gunzipSync } from "node:zlib";
import { EbayError } from "./oauth";

/**
 * Marketing API (nur lesend): Anzeigenbericht je Angebot ueber `ad_report_task`.
 * Ablauf: Bericht anlegen (POST) -> Status abfragen (GET) bis fertig -> Datei laden (GET, TSV, meist gzip).
 *
 * PRUEFEN MIT DEM ERSTEN ECHTEN LAUF: Die Namen der Kennzahlen und der Spalten in der Datei sind nach der eBay-Doku
 * (Marketing API v1, Berichtsarten) und bestem Wissen gesetzt; die Doku-Seite war nur teilweise lesbar. Der Parser sucht
 * die Spalten ueber die Kopfzeile mit mehreren Schreibweisen, damit kleine Abweichungen nicht stoeren.
 */

export const MARKETING_BASE = "https://api.ebay.com/sell/marketing/v1";
export const REPORT_TYPE = "LISTING_PERFORMANCE_REPORT";
export const MARKETPLACE = "EBAY_DE";
/** Basis-Anzeigen (Kosten nur beim Verkauf), wie in P4 beschrieben. */
export const FUNDING_MODEL = "COST_PER_SALE";
/**
 * Dimensionen: eine Zeile je Angebot und Kampagne. eBay verlangt fuer LISTING_PERFORMANCE_REPORT mindestens listing_id UND
 * campaign_id (Fehler 35119 beim ersten echten Lauf, 08.12.2026). Laeuft ein Angebot in zwei Kampagnen, addiert der Parser die Zeilen.
 */
export const DIMENSION_KEYS = ["listing_id", "campaign_id"] as const;
/**
 * Kennzahlen: Impressionen, Klicks, Verkaeufe, Anzeigenumsatz, Anzeigengebuehr. Die Namen sind bei eBay je Bericht verschieden
 * (08.12.2026: `sale_amount_listingsite_currency` lehnt eBay fuer LISTING_PERFORMANCE_REPORT ab, Fehler 35115). Deshalb fragt LEC vor
 * jedem Bericht die Metadaten (`ad_report_metadata`) ab und nimmt je Feld den ersten Namen, den eBay kennt.
 */
export const METRIC_CANDIDATES = {
  impressions: ["impressions"],
  clicks: ["clicks"],
  sold: ["sales", "attributed_sales", "quantity_sold"],
  revenue: ["sales_amount_listingsite_currency", "sale_amount_listingsite_currency", "sales_amount_payout_currency", "sale_amount_payout_currency"],
  fees: ["ad_fees_listingsite_currency", "ad_fees_payout_currency"],
} as const;
/** Rueckfall, wenn die Metadaten nicht lesbar sind: nur Namen, die eBay sicher kennt (ohne Umsatz). */
export const FALLBACK_METRIC_KEYS = ["impressions", "clicks", "sales", "ad_fees_listingsite_currency"] as const;

/** Waehlt aus den bei eBay verfuegbaren Kennzahlen je Feld eine aus; fehlt ein Name, sucht ein Muster (Umsatz, Gebuehr). */
export function chooseMetricKeys(available: readonly string[]): string[] {
  // Gross-/Kleinschreibung egal; geschickt wird der Name so, wie eBay ihn nennt.
  const byLower = new Map(available.map((k) => [k.toLowerCase(), k]));
  const out: string[] = [];
  const pick = (cands: readonly string[], pattern?: RegExp) => {
    const exact = cands.map((c) => byLower.get(c)).find((k): k is string => !!k);
    const viaPattern = pattern ? [...available].sort((a, b) => Number(/listingsite/i.test(b)) - Number(/listingsite/i.test(a))).find((k) => pattern.test(k)) : undefined;
    const hit = exact ?? viaPattern;
    if (hit && !out.includes(hit)) out.push(hit);
  };
  pick(METRIC_CANDIDATES.impressions);
  pick(METRIC_CANDIDATES.clicks);
  pick(METRIC_CANDIDATES.sold);
  pick(METRIC_CANDIDATES.revenue, /^(sales?_amount|sale_amount|attributed_sales?_amount)/i);
  pick(METRIC_CANDIDATES.fees, /^ad_?fees?/i);
  return out;
}

/** Was beim letzten Bericht angefragt und geliefert wurde (zur Fehlersuche in den Einstellungen). */
export interface ReportDiag {
  available: string[] | null;
  requested: string[];
  header: string;
  rows: number;
}
export const REPORT_FORMAT = "TSV_GZIP";

type FetchFn = typeof fetch;

export interface AdListingRow {
  itemId: string;
  impressions: number;
  clicks: number;
  sold: number;
  revenue: number;
  fees: number;
}

export interface ReportTaskStatus {
  id: string;
  status: string;
  /** Adresse der fertigen Datei, falls eBay sie nennt. */
  reportHref: string | null;
}

const dayOnly = (d: Date) => d.toISOString().slice(0, 10);

/** Anfragekoerper fuer den Bericht; Zeitraum von 00:00 des ersten bis 23:59:59 des letzten Tages (UTC). */
export function buildReportTaskBody(from: Date, to: Date, metricKeys: readonly string[] = FALLBACK_METRIC_KEYS): Record<string, unknown> {
  return {
    reportType: REPORT_TYPE,
    marketplaceId: MARKETPLACE,
    fundingModels: [FUNDING_MODEL],
    dateFrom: `${dayOnly(from)}T00:00:00.000Z`,
    dateTo: `${dayOnly(to)}T23:59:59.000Z`,
    dimensions: DIMENSION_KEYS.map((dimensionKey) => ({ dimensionKey })),
    metricKeys: [...metricKeys],
    reportFormat: REPORT_FORMAT,
  };
}

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "X-EBAY-C-MARKETPLACE-ID": MARKETPLACE };
}

/** Deutsche Meldung zu einer Fehlantwort der Marketing API. */
export function marketingErrorMessage(status: number, body: string): string {
  let detail = "";
  try {
    const j = JSON.parse(body) as { errors?: { message?: string; errorId?: number }[] };
    const e = j.errors?.[0];
    if (e?.message) detail = ` (${e.message}${e.errorId ? `, ${e.errorId}` : ""})`;
  } catch {
    /* kein JSON */
  }
  if (status === 401 || status === 403) return `eBay verweigert den Zugriff auf die Anzeigenberichte (${status})${detail}. Fehlt die Berechtigung „Marketing“? Bitte neu mit eBay verbinden.`;
  if (status === 429) return `Das Aufruflimit von eBay ist erreicht${detail}. Später noch einmal versuchen.`;
  if (status >= 500) return `eBay ist gerade nicht erreichbar (${status}). Später noch einmal versuchen.`;
  return `eBay lehnt die Anfrage an die Anzeigenberichte ab (${status})${detail}.`;
}

async function call(fetchFn: FetchFn, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchFn(url, init);
  } catch (e) {
    throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/**
 * Kennzahlen, die eBay fuer den Bericht anbietet (`GET ad_report_metadata/{reportType}`). Antwort: `dimensionMetadata[].metricMetadata[].metricKey`.
 * Gibt `null` zurueck, wenn die Antwort nicht lesbar ist; fehlende Berechtigung (401/403) wirft wie die uebrigen Aufrufe.
 */
export async function fetchMetricKeys(token: string, fetchFn: FetchFn = fetch): Promise<string[] | null> {
  const res = await call(fetchFn, `${MARKETING_BASE}/ad_report_metadata/${REPORT_TYPE}`, { headers: authHeaders(token) });
  const text = await res.text();
  if (res.status === 401 || res.status === 403) throw new EbayError(marketingErrorMessage(res.status, text), res.status);
  if (!res.ok) return null;
  try {
    const j = JSON.parse(text) as { metricMetadata?: { metricKey?: string }[]; dimensionMetadata?: { metricMetadata?: { metricKey?: string }[] }[] };
    const keys = new Set<string>();
    for (const m of j.metricMetadata ?? []) if (m.metricKey) keys.add(m.metricKey);
    for (const d of j.dimensionMetadata ?? []) for (const m of d.metricMetadata ?? []) if (m.metricKey) keys.add(m.metricKey);
    return keys.size ? [...keys] : null;
  } catch {
    return null;
  }
}

/** Legt den Bericht an; eBay antwortet 201 mit der Adresse der Aufgabe im Header `Location`. Gibt die Aufgaben-ID zurueck. */
export async function createAdReportTask(token: string, from: Date, to: Date, fetchFn: FetchFn = fetch, available: string[] | null = null, diag?: ReportDiag): Promise<string> {
  const metricKeys = available ? chooseMetricKeys(available) : [...FALLBACK_METRIC_KEYS];
  if (diag) {
    diag.available = available;
    diag.requested = metricKeys;
  }
  const res = await call(fetchFn, `${MARKETING_BASE}/ad_report_task`, { method: "POST", headers: authHeaders(token), body: JSON.stringify(buildReportTaskBody(from, to, metricKeys)) });
  if (!res.ok) {
    const hint = available ? ` Bei eBay verfügbar: ${available.join(", ")}.` : " Die Liste der Kennzahlen von eBay war nicht lesbar.";
    throw new EbayError(marketingErrorMessage(res.status, await res.text()) + (res.status === 400 ? hint : ""), res.status);
  }
  const loc = res.headers.get("Location") ?? res.headers.get("location");
  const id = loc ? loc.split("/").filter(Boolean).pop() : null;
  if (!id) throw new EbayError("eBay hat den Anzeigenbericht angenommen, aber keine Aufgaben-Nummer genannt.");
  return id;
}

export async function getAdReportTask(token: string, taskId: string, fetchFn: FetchFn = fetch): Promise<ReportTaskStatus> {
  const res = await call(fetchFn, `${MARKETING_BASE}/ad_report_task/${encodeURIComponent(taskId)}`, { headers: authHeaders(token) });
  const text = await res.text();
  if (!res.ok) throw new EbayError(marketingErrorMessage(res.status, text), res.status);
  let j: { reportTaskId?: string; reportTaskStatus?: string; reportHref?: string; reportTaskStatusMessage?: string } = {};
  try {
    j = JSON.parse(text);
  } catch {
    throw new EbayError("eBay hat den Stand des Anzeigenberichts unlesbar beantwortet.");
  }
  const status = (j.reportTaskStatus ?? "").toUpperCase();
  if (status === "FAILED") throw new EbayError(`eBay konnte den Anzeigenbericht nicht erstellen${j.reportTaskStatusMessage ? ` (${j.reportTaskStatusMessage})` : ""}.`);
  return { id: j.reportTaskId ?? taskId, status, reportHref: j.reportHref ?? null };
}

/** Datei laden: Adresse aus der Aufgabe, sonst `/ad_report/{id}`. Gzip wird erkannt (Magic 1f 8b) und entpackt. */
export async function downloadAdReport(token: string, task: ReportTaskStatus, fetchFn: FetchFn = fetch): Promise<string> {
  const url = task.reportHref && /^https?:\/\//.test(task.reportHref) ? task.reportHref : `${MARKETING_BASE}/ad_report/${encodeURIComponent(task.id)}`;
  const res = await call(fetchFn, url, { headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": MARKETPLACE } });
  if (!res.ok) throw new EbayError(marketingErrorMessage(res.status, await res.text()), res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  const raw = buf.length > 2 && buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf;
  return raw.toString("utf8");
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const COLS = {
  itemId: ["listingid", "itemid", "ebayitemid", "listing"],
  impressions: ["impressions", "adimpressions", "cpsimpressions"],
  clicks: ["clicks", "adclicks", "cpsclicks"],
  sold: ["sales", "attributedsales", "adsales", "unitssold", "cpsattributedsales", "quantitysold"],
  revenue: ["salesamountlistingsitecurrency", "saleamountlistingsitecurrency", "salesamountpayoutcurrency", "saleamountpayoutcurrency", "saleamount", "salesamount", "adrevenue", "cpssaleamountlistingsitecurrency"],
  fees: ["adfeeslistingsitecurrency", "adfees", "adfee", "cpsadfeeslistingsitecurrency", "adfeespayoutcurrency"],
} as const;

function number(s: string | undefined): number {
  // Waehrung kann als Zeichen oder Kuerzel dastehen ("EUR 8.99", "8,99 €"); alles ausser Ziffern, Punkt, Komma, Minus faellt weg.
  const t = (s ?? "").replace(/[^0-9.,-]/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

/** Wertet die TSV-Datei aus. Spalten werden ueber die Kopfzeile gefunden (Reihenfolge egal); ohne Angebotsspalte Fehler. Gleiche Angebote werden addiert. */
export function parseAdReportTsv(text: string): AdListingRow[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length === 0) return [];
  const head = lines[0].split("\t").map(norm);
  const find = (names: readonly string[]) => {
    for (const n of names) {
      const i = head.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
  const findRe = (re: RegExp, not?: RegExp) => head.findIndex((h) => re.test(h) && !(not && not.test(h)));
  const idx = {
    itemId: find(COLS.itemId),
    impressions: find(COLS.impressions),
    clicks: find(COLS.clicks),
    sold: find(COLS.sold),
    // Rueckfall ueber Muster, falls eBay die Spalten anders benennt (erster echter Lauf 08.12.2026: Umsatz und Gebuehr 0).
    revenue: find(COLS.revenue) >= 0 ? find(COLS.revenue) : findRe(/(saleamount|salesamount|revenue)/, /fee/),
    fees: find(COLS.fees) >= 0 ? find(COLS.fees) : findRe(/adfee/),
  };
  if (idx.itemId < 0) throw new EbayError(`Der Anzeigenbericht hat keine Angebotsspalte (gefunden: ${lines[0].split("\t").join(", ").slice(0, 200)}).`);
  const out = new Map<string, AdListingRow>();
  for (const line of lines.slice(1)) {
    const c = line.split("\t");
    const itemId = (c[idx.itemId] ?? "").trim();
    if (!/^\d{6,}$/.test(itemId)) continue;
    const at = (i: number) => (i >= 0 ? number(c[i]) : 0);
    const cur = out.get(itemId) ?? { itemId, impressions: 0, clicks: 0, sold: 0, revenue: 0, fees: 0 };
    cur.impressions += at(idx.impressions);
    cur.clicks += at(idx.clicks);
    cur.sold += at(idx.sold);
    cur.revenue += at(idx.revenue);
    cur.fees += at(idx.fees);
    out.set(itemId, cur);
  }
  return [...out.values()];
}

/** Gesamtablauf: anlegen, warten (Abfrage alle `pollMs`, hoechstens `maxPolls` Mal, Vorgabe 15 s × 120 = 30 Minuten), laden, auswerten. */
export async function fetchAdListingReport(
  token: string,
  from: Date,
  to: Date,
  fetchFn: FetchFn = fetch,
  opts: { pollMs?: number; maxPolls?: number; sleep?: (ms: number) => Promise<void>; diag?: ReportDiag } = {}
): Promise<AdListingRow[]> {
  // eBay braucht fuer den Bericht oft mehr als fuenf Minuten (08.12.2026); gewartet wird bis zu 30 Minuten.
  const pollMs = opts.pollMs ?? 15_000;
  const maxPolls = opts.maxPolls ?? 120;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const available = await fetchMetricKeys(token, fetchFn);
  const id = await createAdReportTask(token, from, to, fetchFn, available, opts.diag);
  for (let i = 0; i < maxPolls; i++) {
    const t = await getAdReportTask(token, id, fetchFn);
    if (t.status === "SUCCESS") {
      const text = await downloadAdReport(token, t, fetchFn);
      const rows = parseAdReportTsv(text);
      if (opts.diag) {
        opts.diag.header = text.replace(/^\uFEFF/, "").split(/\r?\n/)[0]?.split("\t").join(", ").slice(0, 400) ?? "";
        opts.diag.rows = rows.length;
      }
      return rows;
    }
    await sleep(pollMs);
  }
  throw new EbayError("Der Anzeigenbericht ist bei eBay nach 30 Minuten noch nicht fertig. Später noch einmal versuchen.");
}
