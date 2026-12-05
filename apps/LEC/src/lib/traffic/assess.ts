/**
 * Was der eBay-Traffic-Bericht fuer ein Angebot bedeutet (Chris, 29.11.): nur zwei Faelle sind eine Aufgabe.
 *  - unsichtbar: seit mindestens 30 Tagen gelistet, in 90 Tagen kein einziger Aufruf -> neu einstellen oder auslisten.
 *  - angesehen, aber nicht gekauft: mindestens 30 Aufrufe, null Verkaeufe -> meist der Preis, sonst Foto/Zustand/Titel.
 * Ein Bericht, der aelter als 100 Tage ist, sagt nichts mehr ueber heute.
 * Zeiten und Schwellen richten sich nach der echten Berichtslaenge (`days`, Review 02.12., T5): 90 Tage sind der Standard (aelterer Traffic-Bericht),
 * die Schwelle von 30 Aufrufen gilt fuer 90 Tage und wird anteilig umgerechnet.
 */
import type { TrafficRanks } from "./percentile";

export type TrafficKind = "unsichtbar" | "angesehen" | "laeuft" | "ruhig";

/** `sold` ist das Größere aus dem Bericht und den eigenen Verkäufen der letzten 90 Tage (Chris, 02.12.2026: der Bericht endet am Berichtstag, ein Verkauf danach fehlt sonst, und es stand „0 Verkäufe“ bei einem Artikel, der gestern verkauft wurde). */
export interface TrafficInput {
  views: number | null;
  impressions: number | null;
  sold: number | null;
  at: Date | null;
  now: Date;
  active: boolean;
  stock: number;
  listedDays: number | null;
  vk: number | null;
  marketValue: number | null;
  /** Laenge des Berichtszeitraums in Tagen (Standard 90). */
  days?: number | null;
  /** Beginn des Berichtszeitraums (null = unbekannt). */
  from?: Date | null;
  /** Organische Zahlen laut Kampagnenbericht (ohne Anzeigen); null bei aelteren Berichten. */
  organic?: { clicks: number; impressions: number; sold: number } | null;
  /** Anzeigendaten aus dem Kampagnenbericht (null, wenn nur der Traffic-Bericht gelesen wurde). */
  ads?: { impressions: number; clicks: number; sold: number; revenue: number; fees: number } | null;
}

export interface TrafficInfo {
  views: number;
  impressions: number;
  sold: number;
  /** Stand des Berichts (ISO, Tag). */
  at: string;
  /** Beginn des Berichtszeitraums (ISO, Tag), null = unbekannt. */
  from: string | null;
  /** Laenge des Berichtszeitraums in Tagen. */
  days: number;
  /** Der Artikel steht nicht im jüngsten Bericht: Zahlen aus einem älteren, ohne Rang und Sterne (percentile.ts). */
  stale?: boolean;
  kind: TrafficKind;
  /** Aufgabe fuer die Sortiment-Reiter (nur bei Bestand und aktivem Angebot). */
  action: boolean;
  /** Eine Zeile, die sagt, was zu tun ist (oder wie es laeuft). */
  text: string;
  /** Klickrate in Prozent (Aufrufe je Impression), null ohne Impressions. */
  ctr?: number | null;
  /** Conversion in Prozent (Verkäufe je Aufruf), null ohne Aufrufe. */
  conv?: number | null;
  /** Klickrate der organischen Impressions in Prozent (Grundlage für Rang und Sterne). `undefined` = Bericht ohne organische Zahlen (dann gilt `ctr`), null = keine organischen Impressions. */
  orgCtr?: number | null;
  /** Einordnung gegen alle aktiven Artikel mit Traffic-Bericht (siehe percentile.ts). */
  ranks?: TrafficRanks;
  /** Sterne (1 bis 5) aus Klickrate und Conversion gegen alle anderen, null ohne genug Daten (siehe percentile.ts). */
  stars?: { value: 1 | 2 | 3 | 4 | 5; score: number } | null;
  /** Anzeigen laut Kampagnenbericht: Zahlen und abgeleitete Raten. */
  ads?: AdInfo | null;
}

export interface AdInfo {
  impressions: number;
  clicks: number;
  /** Verkauft mit Anzeigen (Stück). */
  sold: number;
  /** Organisch verkauft: laut Bericht, sonst alle Verkäufe minus die mit Anzeigen. */
  organicSold: number;
  revenue: number;
  fees: number;
  /** Klickrate der Anzeigen in Prozent, null ohne Impressions. */
  ctr: number | null;
  /** Conversion der Anzeigenklicks in Prozent, null ohne Klicks. */
  conv: number | null;
  /** Umsatz je Euro Anzeigengebühr, null ohne Gebühren. */
  roas: number | null;
  /** Gebühr je Anzeigenverkauf in Euro, null ohne Verkauf. */
  feePerSale: number | null;
  /** Anzeigengebühr in Prozent vom Anzeigenumsatz (der gezahlte Satz), null ohne Umsatz. */
  rate: number | null;
}

export const TRAFFIC_MAX_AGE_DAYS = 100;
export const TRAFFIC_MIN_VIEWS = 30;
export const TRAFFIC_BASE_DAYS = 90;

/** Mindestzahl Aufrufe ohne Verkauf, ab der „angesehen, aber nicht gekauft“ gilt: 30 bei 90 Tagen, sonst anteilig (mindestens 10). */
export function minViewsFor(days: number | null | undefined): number {
  return Math.max(10, Math.round((TRAFFIC_MIN_VIEWS * (days ?? TRAFFIC_BASE_DAYS)) / TRAFFIC_BASE_DAYS));
}
export const TRAFFIC_MIN_LISTED_DAYS = 30;

const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

export function assessTraffic(i: TrafficInput): TrafficInfo | null {
  if (i.views === null || i.sold === null || !i.at) return null;
  if ((i.now.getTime() - i.at.getTime()) / 86_400_000 > TRAFFIC_MAX_AGE_DAYS) return null;
  const imp = i.impressions ?? 0;
  const days = i.days && i.days > 0 ? i.days : TRAFFIC_BASE_DAYS;
  const adInfo: AdInfo | null = i.ads ? buildAdInfo(i.ads, i.sold ?? 0, i.organic?.sold) : null;
  const orgCtr = i.organic ? (i.organic.impressions > 0 ? Math.round((i.organic.clicks / i.organic.impressions) * 10000) / 100 : null) : undefined;
  const base = { ads: adInfo, views: i.views, impressions: imp, sold: i.sold, at: i.at.toISOString().slice(0, 10), from: i.from ? i.from.toISOString().slice(0, 10) : null, days, orgCtr, ctr: imp > 0 ? Math.round((i.views / imp) * 10000) / 100 : null, conv: i.views > 0 ? Math.round((i.sold / i.views) * 1000) / 10 : null };
  const actionable = i.active && i.stock > 0;
  if (i.views === 0) {
    if (i.listedDays !== null && i.listedDays >= TRAFFIC_MIN_LISTED_DAYS) {
      return { ...base, kind: "unsichtbar", action: actionable, text: `In ${days} Tagen kein einziger Aufruf: niemand sieht das Angebot. Neu einstellen (frisch gelistet) oder auslisten.` };
    }
    return { ...base, kind: "ruhig", action: false, text: "Noch keine Aufrufe, aber erst kurz gelistet." };
  }
  if (i.sold === 0 && i.views >= minViewsFor(days)) {
    let why = "Der Preis liegt am Markt: Foto, Zustand und Titel prüfen.";
    if (i.vk && i.marketValue && i.marketValue > 0 && i.vk > i.marketValue * 1.05) {
      const pct = Math.round((i.vk / i.marketValue - 1) * 100);
      why = `Dein Preis liegt ${pct} % über dem Marktwert (${eur(i.marketValue)}): auf etwa ${eur(i.marketValue)} senken.`;
    }
    return { ...base, kind: "angesehen", action: actionable, text: `${i.views} Aufrufe, kein Verkauf in ${days} Tagen. ${why}` };
  }
  const cr = i.views > 0 ? Math.round((i.sold / i.views) * 1000) / 10 : 0;
  return { ...base, kind: "laeuft", action: false, text: `${i.sold} Verkauf${i.sold === 1 ? "" : "e"} aus ${i.views} Aufrufen (${String(cr).replace(".", ",")} %).` };
}

/**
 * Verkaufte Stück für die Traffic-Bewertung: das Größere aus dem Bericht und den eigenen Verkäufen seit Berichtsbeginn (Sale-Tabelle, Review 02.12., T5;
 * ohne bekannten Beginn die letzten 90 Tage). Der Bericht endet am
 * Berichtstag; ein Verkauf danach fehlt dort, und Conversion und Hinweis zeigten „0 Verkäufe“ bei einem verkauften Artikel (Chris, 02.12.2026).
 * Ohne Bericht (null) bleibt es null.
 */
export function soldWithOwnSales(reportSold: number | null | undefined, ownSold: number | null | undefined): number | null {
  if (reportSold === null || reportSold === undefined) return null;
  return Math.max(reportSold, ownSold ?? 0);
}

/**
 * Tag „viel angesehen, kaum gekauft“ (Chris, 02.12.2026): viele Aufrufe, aber eine Conversion im schwächsten Drittel aller Artikel. Dann ist der Preis
 * (oder das Foto) wahrscheinlich zu hoch. Nur für aktive Artikel mit Bestand und genug Aufrufen; wer ohnehin keinen einzigen Verkauf hat,
 * trägt schon die Marke „N Aufrufe, 0 Verkäufe“.
 */
export function viewedButRarelyBought(t: (Pick<TrafficInfo, "views" | "kind" | "ranks"> & Partial<Pick<TrafficInfo, "days" | "stale">>) | null | undefined, active: boolean, stock: number): boolean {
  if (!t || !active || stock <= 0 || t.views < minViewsFor(t.days) || t.kind === "angesehen" || t.stale) return false;
  const r = t.ranks;
  if (!r?.views || !r.conv) return false;
  return r.views.top <= 30 && r.conv.top >= 70;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function buildAdInfo(a: { impressions: number; clicks: number; sold: number; revenue: number; fees: number }, totalSold: number, organicSold?: number | null): AdInfo {
  return {
    impressions: a.impressions,
    clicks: a.clicks,
    sold: a.sold,
    organicSold: organicSold != null ? organicSold : Math.max(0, totalSold - a.sold),
    revenue: a.revenue,
    fees: a.fees,
    ctr: a.impressions > 0 ? Math.round((a.clicks / a.impressions) * 10000) / 100 : null,
    conv: a.clicks > 0 ? r1((a.sold / a.clicks) * 100) : null,
    roas: a.fees > 0 ? Math.round((a.revenue / a.fees) * 10) / 10 : null,
    feePerSale: a.sold > 0 ? Math.round((a.fees / a.sold) * 100) / 100 : null,
    rate: a.revenue > 0 ? r1((a.fees / a.revenue) * 100) : null,
  };
}


/** Länge des aktuellen Berichtszeitraums für Spaltenköpfe: die häufigste Länge unter den Zeilen aus dem jüngsten Bericht, sonst 90. */
export function reportDaysOf(rows: ReadonlyArray<{ traffic?: { days: number; stale?: boolean } | null }>): number {
  const count = new Map<number, number>();
  for (const r of rows) if (r.traffic && !r.traffic.stale) count.set(r.traffic.days, (count.get(r.traffic.days) ?? 0) + 1);
  let best = TRAFFIC_BASE_DAYS;
  let n = 0;
  for (const [d, c] of count) if (c > n) {
    best = d;
    n = c;
  }
  return best;
}
