/**
 * eBay-Traffic-Bericht (Seller Hub, "Listings Traffic Report", CSV mit Semikolon, 90 Tage):
 * je Angebot Impressions, Seitenaufrufe und verkaufte Stueck. Wir lesen nur, was fuer Entscheidungen taugt.
 */
export interface TrafficRow {
  itemId: string;
  title: string;
  impressions: number;
  views: number;
  sold: number;
}

export interface TrafficReport {
  /** Ende des Berichtszeitraums (Tag, 12:00 UTC); null, wenn die Kopfzeile nicht lesbar war. */
  periodEnd: Date | null;
  rows: TrafficRow[];
}

const MONTHS: Record<string, number> = { jan: 0, feb: 1, "mär": 2, mar: 2, apr: 3, mai: 4, jun: 5, jul: 6, aug: 7, sep: 8, okt: 9, nov: 10, dez: 11 };

/** "2,560" -> 2560 (Komma = Tausender im Bericht), leer/Strich -> 0. */
export function trafficNumber(s: string | undefined): number {
  const t = (s ?? "").replace(/[%\s"]/g, "").replace(/,/g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

function splitLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === ";" && !quoted) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** "Bericht vom 31. Aug 2026 bis 29. Nov 2026 ..." -> 29.11.2026. */
export function parsePeriodEnd(text: string): Date | null {
  const m = /bis\s+(\d{1,2})\.\s*([A-Za-zäöüÄÖÜ]{3,})\.?\s+(\d{4})/.exec(text);
  if (!m) return null;
  const mon = MONTHS[m[2].slice(0, 3).toLowerCase()];
  if (mon === undefined) return null;
  return new Date(Date.UTC(Number(m[3]), mon, Number(m[1]), 12));
}

export function parseTrafficReport(text: string): TrafficReport {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const headIdx = lines.findIndex((l) => l.startsWith("Angebotstitel;"));
  if (headIdx < 0) return { periodEnd: parsePeriodEnd(text), rows: [] };
  const head = splitLine(lines[headIdx]);
  const col = (prefix: string) => head.findIndex((h) => h.startsWith(prefix));
  const iId = col("eBay-Artikelnummer");
  const iImp = col("Gesamtanzahl Impressions");
  const iViews = col("Gesamtzahl Seitenaufrufe");
  const iSold = col("Verkaufte St");
  if (iId < 0 || iViews < 0 || iSold < 0) return { periodEnd: parsePeriodEnd(text), rows: [] };
  const rows: TrafficRow[] = [];
  for (const line of lines.slice(headIdx + 1)) {
    if (!line.trim()) continue;
    const f = splitLine(line);
    const itemId = (f[iId] ?? "").replace(/[^0-9]/g, "");
    if (!itemId) continue;
    rows.push({ itemId, title: f[0] ?? "", impressions: iImp >= 0 ? trafficNumber(f[iImp]) : 0, views: trafficNumber(f[iViews]), sold: trafficNumber(f[iSold]) });
  }
  return { periodEnd: parsePeriodEnd(text), rows };
}
