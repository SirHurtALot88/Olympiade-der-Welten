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
  /** Angebotsstart (Spalte „Angebotsstart“): echtes Einstelldatum des Angebots, null wenn nicht lesbar. */
  listedAt?: Date | null;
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

/**
 * "4.99 €" -> 4.99, "898" -> 898, "50.00%" -> 50; leer oder unlesbar -> 0.
 * Erkennt auch das deutsche Zahlenformat (Review 02.12., T10): "4,99 €" -> 4.99 und "1.234,56" -> 1234.56. Ein Komma vor genau drei Ziffern
 * ("1,234" oder "1,234.56") ist ein Tausendertrenner, wie im bisherigen Export.
 */
export function campaignNumber(s: string | undefined): number {
  let t = (s ?? "").replace(/[€%\s]/g, "");
  if (/^-?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d*,\d{1,2}$/.test(t)) t = t.replace(",", ".");
  else t = t.replace(/,/g, "");
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

/** Berichtslänge in Tagen (Start und Ende zählen mit: 04. Sep bis 02. Dec = 90); null, wenn ein Datum fehlt. */
export function campaignDays(report: Pick<CampaignReport, "periodStart" | "periodEnd">): number | null {
  if (!report.periodStart || !report.periodEnd) return null;
  const d = Math.round((report.periodEnd.getTime() - report.periodStart.getTime()) / 86_400_000) + 1;
  return d >= 1 ? d : null;
}

/** Berichte unter so vielen Tagen sind Kurzberichte (Anzeigen-Test): sie überschreiben die Traffic-Zahlen nicht. */
export const CAMPAIGN_MIN_DAYS = 60;

/** Obergrenze für Anzeigengebühr geteilt durch Anzeigenumsatz; darüber stimmt die Datei nicht (Zahlenformat?). */
export const CAMPAIGN_MAX_FEE_SHARE = 0.5;

/** Kennzahlen des ganzen Berichts (alle Zeilen, auch beendete: die Gebühren sind angefallen). */
export interface CampaignSummary {
  rows: number;
  activeRows: number;
  adImpressions: number;
  adClicks: number;
  adSold: number;
  organicSold: number;
  adRevenue: number;
  adFees: number;
  /** Organische Stück mal Angebotspreis (Näherung für den organischen Umsatz). */
  organicRevenue: number;
  /** Gebühr je Euro Anzeigenumsatz (Bruch), null ohne Umsatz. */
  adFeeShare: number | null;
  /** Gemessener Anzeigensatz: Σ Gebühren ÷ (Anzeigenumsatz + organische Stück × Preis) als Bruch, null ohne Umsatz. */
  measuredAdRate: number | null;
}

export function summarizeCampaign(report: CampaignReport): CampaignSummary {
  let adImpressions = 0, adClicks = 0, adSold = 0, organicSold = 0, adRevenue = 0, adFees = 0, organicRevenue = 0, activeRows = 0;
  for (const r of report.rows) {
    if (r.active) activeRows++;
    adImpressions += r.adImpressions;
    adClicks += r.adClicks;
    adSold += r.adSold;
    organicSold += r.organicSold;
    adRevenue += r.adRevenue;
    adFees += r.adFees;
    if (r.price != null && r.price > 0) organicRevenue += r.organicSold * r.price;
  }
  const base = adRevenue + organicRevenue;
  return {
    rows: report.rows.length,
    activeRows,
    adImpressions,
    adClicks,
    adSold,
    organicSold,
    adRevenue: Math.round(adRevenue * 100) / 100,
    adFees: Math.round(adFees * 100) / 100,
    organicRevenue: Math.round(organicRevenue * 100) / 100,
    adFeeShare: adRevenue > 0 ? adFees / adRevenue : null,
    measuredAdRate: base > 0 ? Math.round((adFees / base) * 10000) / 10000 : null,
  };
}

/** Plausibilitätsprüfung (Review 02.12., T10): Meldung, wenn die Gebühren mehr als die Hälfte des Anzeigenumsatzes ausmachen, sonst null. */
export function campaignImplausible(report: CampaignReport): string | null {
  const sum = summarizeCampaign(report);
  if (sum.adFeeShare !== null && sum.adFeeShare > CAMPAIGN_MAX_FEE_SHARE) {
    const pct = Math.round(sum.adFeeShare * 100);
    return `Import abgebrochen: Die Anzeigengebühren (${sum.adFees.toFixed(2).replace(".", ",")} €) liegen bei ${pct} % des Anzeigenumsatzes (${sum.adRevenue.toFixed(2).replace(".", ",")} €). Das ist unplausibel, vermutlich stimmt das Zahlenformat der Datei nicht. Es wurde nichts gespeichert.`;
  }
  return null;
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
    start: idx("Angebotsstart"),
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
      listedAt: c.start >= 0 ? parseCampaignDate(f[c.start]) : null,
    });
  }
  return { periodStart, periodEnd, rows };
}
