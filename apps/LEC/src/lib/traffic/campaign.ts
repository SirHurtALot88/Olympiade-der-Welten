/**
 * Kampagnenbericht je Angebot (Seller Hub, Marketing, Kampagnen, "Kampagne für Alle", CSV mit Semikolon, Chris 02.12.2026).
 * Besser als der Traffic-Bericht: Status je Angebot (Aktiv oder Beendet/Entfernt), Preis, Bestand sowie Anzeigen und organische Zahlen
 * (Impressions, Klicks, Verkäufe) und die Anzeigengebühren je Angebot. Packs und andere Spiele stehen nicht drin.
 * Zahlen mit Punkt als Dezimalzeichen ("4.99 €", "50.00%"), Monate gemischt deutsch und englisch ("Sep", "Dec").
 */
export interface CampaignRow {
  itemId: string;
  title: string;
  /** true = Aktiv, false = Beendet/Entfernt (oder anderer Status). */
  active: boolean;
  status: string;
  price: number | null;
  stock: number | null;
  adImpressions: number;
  adClicks: number;
  adSold: number;
  organicSold: number;
  organicClicks: number;
  organicImpressions: number;
  adRevenue: number;
  adFees: number;
}

export interface CampaignReport {
  /** Ende des Berichtszeitraums (Tag, 12:00 UTC); null, wenn nicht lesbar. */
  periodEnd: Date | null;
  periodStart: Date | null;
  rows: CampaignRow[];
}

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, "mär": 2, apr: 3, may: 4, mai: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, dez: 11 };

/** "02. Dec 2026" oder "29. Okt 2026" -> Datum (12:00 UTC); sonst null. */
export function parseCampaignDate(s: string | undefined): Date | null {
  const m = /^\s*(\d{1,2})\.\s*([A-Za-zäöüÄÖÜ]{3,})\.?\s+(\d{4})\s*$/.exec(s ?? "");
  if (!m) return null;
  const mon = MONTHS[m[2].slice(0, 3).toLowerCase()];
  return mon === undefined ? null : new Date(Date.UTC(Number(m[3]), mon, Number(m[1]), 12));
}

/** "4.99 €" -> 4.99, "898" -> 898, "50.00%" -> 50; leer oder unlesbar -> 0. */
export function campaignNumber(s: string | undefined): number {
  const t = (s ?? "").replace(/[€%\s]/g, "").replace(/,/g, "");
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

/** Erkennt den Kampagnenbericht an seiner Kopfzeile. */
export function isCampaignReport(text: string): boolean {
  return /(^|\n)﻿?Startdatum;Enddatum;Name der Kampagne;/.test(text) && text.includes("Artikelnr.");
}

export function parseCampaignReport(text: string): CampaignReport {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const headIdx = lines.findIndex((l) => l.startsWith("Startdatum;Enddatum;"));
  if (headIdx < 0) return { periodEnd: null, periodStart: null, rows: [] };
  const head = splitLine(lines[headIdx]).map((h) => h.trim());
  const idx = (prefix: string) => head.findIndex((h) => h.startsWith(prefix));
  const iId = idx("Artikelnr.");
  const iStatus = idx("Status");
  if (iId < 0 || iStatus < 0) return { periodEnd: null, periodStart: null, rows: [] };
  const c = {
    title: idx("Titel"),
    price: idx("Preis"),
    stock: idx("Verfügbare Stückzahl"),
    adImp: idx("Anzeigen-Impressions"),
    adClk: idx("Anzeigen-Klicks insgesamt"),
    adSold: idx("Verkauft mit Anzeigen - Gesamtstückzahl"),
    orgSold: idx("Organisch verkauft"),
    rev: idx("Gesamtumsatz mit Anzeigen"),
    fee: idx("Anzeigengebühren (ohne MwSt.)"),
    orgClk: idx("Organische Klicks"),
    orgImp: idx("Organische Impressions"),
  };
  const rows: CampaignRow[] = [];
  let periodStart: Date | null = null;
  let periodEnd: Date | null = null;
  for (const line of lines.slice(headIdx + 1)) {
    if (!line.trim()) continue;
    const f = splitLine(line);
    const itemId = (f[iId] ?? "").replace(/[^0-9]/g, "");
    if (!itemId) continue;
    if (!periodEnd) {
      periodStart = parseCampaignDate(f[0]);
      periodEnd = parseCampaignDate(f[1]);
    }
    const status = (f[iStatus] ?? "").trim();
    const n = (i: number) => (i >= 0 ? campaignNumber(f[i]) : 0);
    rows.push({
      itemId,
      title: c.title >= 0 ? (f[c.title] ?? "").trim() : "",
      active: /^aktiv$/i.test(status),
      status,
      price: c.price >= 0 && (f[c.price] ?? "").trim() ? campaignNumber(f[c.price]) : null,
      stock: c.stock >= 0 && (f[c.stock] ?? "").trim() ? campaignNumber(f[c.stock]) : null,
      adImpressions: n(c.adImp),
      adClicks: n(c.adClk),
      adSold: n(c.adSold),
      organicSold: n(c.orgSold),
      organicClicks: n(c.orgClk),
      organicImpressions: n(c.orgImp),
      adRevenue: n(c.rev),
      adFees: n(c.fee),
    });
  }
  return { periodStart, periodEnd, rows };
}
