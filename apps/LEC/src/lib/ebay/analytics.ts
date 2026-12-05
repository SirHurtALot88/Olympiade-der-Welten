import { EbayError } from "./oauth";

/**
 * Analytics API (nur lesend): Traffic je Angebot ueber `GET /sell/analytics/v1/traffic_report`.
 * Je Aufruf hoechstens 200 Angebote (Filter `listing_ids`); eBay erlaubt 100 Aufrufe am Tag.
 *
 * PRUEFEN MIT DEM ERSTEN ECHTEN LAUF: Aufbau von Filter und Antwort nach bestem Wissen der Doku (Analytics API v1);
 * die Doku-Seite war nicht lesbar. Die Antwort wird ueber `header.metrics[].key` ausgewertet, nicht ueber feste Positionen.
 */

export const ANALYTICS_BASE = "https://api.ebay.com/sell/analytics/v1";
export const TRAFFIC_METRICS = ["LISTING_IMPRESSION_TOTAL", "LISTING_VIEWS_TOTAL", "CLICK_THROUGH_RATE", "TRANSACTION"] as const;
export const LISTINGS_PER_CALL = 200;
/** eBay-Limit: 100 Aufrufe je Tag; LEC bricht davor ab, damit nichts anderes leidet. */
export const MAX_CALLS_PER_RUN = 60;

export interface TrafficListing {
  itemId: string;
  impressions: number;
  views: number;
  transactions: number;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

export function buildTrafficUrl(itemIds: string[], from: Date, to: Date): string {
  const filter = `marketplace_ids:{EBAY_DE},date_range:[${ymd(from)}..${ymd(to)}],listing_ids:{${itemIds.join("|")}}`;
  // eBay erwartet die Klammern des Filters unkodiert.
  return `${ANALYTICS_BASE}/traffic_report?dimension=LISTING&metric=${TRAFFIC_METRICS.join(",")}&filter=${filter}`;
}

interface TrafficResponse {
  header?: { metrics?: { key?: string }[] };
  records?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: number | string | null }[] }[];
  errors?: { message?: string }[];
}

/** Wertet eine Antwort aus; Zeilen ohne Angebotsnummer werden uebergangen. */
export function parseTrafficResponse(body: TrafficResponse): TrafficListing[] {
  const keys = (body.header?.metrics ?? []).map((m) => m.key ?? "");
  const pos = (k: string) => keys.indexOf(k);
  const iImp = pos("LISTING_IMPRESSION_TOTAL");
  const iViews = pos("LISTING_VIEWS_TOTAL");
  const iTx = pos("TRANSACTION");
  const n = (v: unknown) => {
    const x = Number(v);
    return Number.isFinite(x) ? x : 0;
  };
  const out: TrafficListing[] = [];
  for (const r of body.records ?? []) {
    const itemId = r.dimensionValues?.[0]?.value;
    if (!itemId) continue;
    const mv = r.metricValues ?? [];
    out.push({ itemId, impressions: iImp >= 0 ? n(mv[iImp]?.value) : 0, views: iViews >= 0 ? n(mv[iViews]?.value) : 0, transactions: iTx >= 0 ? n(mv[iTx]?.value) : 0 });
  }
  return out;
}

export function trafficErrorMessage(status: number, text: string): string {
  let detail = "";
  try {
    const m = (JSON.parse(text) as TrafficResponse).errors?.[0]?.message;
    if (m) detail = ` (${m})`;
  } catch {
    /* kein JSON */
  }
  if (status === 401 || status === 403) return `eBay verweigert den Zugriff auf die Traffic-Zahlen (${status})${detail}. Fehlt die Berechtigung „Analytics“? Bitte neu mit eBay verbinden.`;
  if (status === 429) return `Das Tageslimit für Traffic-Abrufe bei eBay ist erreicht${detail}. Morgen noch einmal versuchen.`;
  if (status >= 500) return `eBay ist gerade nicht erreichbar (${status}). Später noch einmal versuchen.`;
  return `eBay lehnt die Traffic-Anfrage ab (${status})${detail}.`;
}

/** Traffic aller genannten Angebote, in Paketen zu 200. Mehr Pakete als `MAX_CALLS_PER_RUN` werden nicht abgerufen (Fehler). */
export async function fetchTraffic(token: string, itemIds: string[], from: Date, to: Date, fetchFn: typeof fetch = fetch): Promise<TrafficListing[]> {
  const ids = [...new Set(itemIds)];
  const calls = Math.ceil(ids.length / LISTINGS_PER_CALL);
  if (calls > MAX_CALLS_PER_RUN) throw new EbayError(`Zu viele Angebote für das Tageslimit der Traffic-Abrufe (${ids.length}).`);
  const out: TrafficListing[] = [];
  for (let i = 0; i < ids.length; i += LISTINGS_PER_CALL) {
    let res: Response;
    try {
      res = await fetchFn(buildTrafficUrl(ids.slice(i, i + LISTINGS_PER_CALL), from, to), { headers: { Authorization: `Bearer ${token}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_DE" } });
    } catch (e) {
      throw new EbayError(`Verbindung zu eBay fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`);
    }
    const text = await res.text();
    if (!res.ok) throw new EbayError(trafficErrorMessage(res.status, text), res.status);
    let body: TrafficResponse;
    try {
      body = JSON.parse(text) as TrafficResponse;
    } catch {
      throw new EbayError("eBay hat die Traffic-Zahlen unlesbar beantwortet.");
    }
    out.push(...parseTrafficResponse(body));
  }
  return out;
}
