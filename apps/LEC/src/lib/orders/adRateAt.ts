import type { PrismaClient } from "@prisma/client";
import { AD_SALES_SHARE } from "../pricing/ebayFees";

/** Verlauf des eingestellten Satzes je Artikel (aufsteigend nach `since`) und je Woche der Anteil der Verkaeufe ueber Anzeigen. */
export interface AdHistory {
  rates: Map<string, { since: number; rate: number }[]>;
  weeks: { start: number; end: number; share: Map<string, number> }[];
}

export const EMPTY_AD_HISTORY: AdHistory = { rates: new Map(), weeks: [] };

/** Satz in Prozent, der zum Zeitpunkt `at` bei diesem Artikel eingestellt war; null, wenn vorher kein Eintrag existiert. */
export function offerPercentAt(h: AdHistory, articleId: string | null, at: Date): number | null {
  if (!articleId) return null;
  const list = h.rates.get(articleId);
  if (!list) return null;
  let found: number | null = null;
  for (const e of list) {
    if (e.since <= at.getTime()) found = e.rate;
    else break;
  }
  return found;
}

/** Anteil der Verkaeufe ueber Anzeigen laut eBay-Wochenbericht des Artikels in der Woche von `at`; null ohne Wochenzeile oder ohne Verkaeufe. */
export function adShareAt(h: AdHistory, articleId: string | null, at: Date): number | null {
  if (!articleId) return null;
  const t = at.getTime();
  const w = h.weeks.find((x) => t >= x.start && t < x.end);
  return w?.share.get(articleId) ?? null;
}

export interface ItemAdRate {
  /** Anteil vom Umsatz (netto), mit dem die Position gerechnet wird; null = globaler Durchschnitt. */
  rate: number | null;
  /** Eingestellter Satz in Prozent zum Verkaufszeitpunkt, null unbekannt. */
  percent: number | null;
  /** Anteil Anzeigenverkaeufe: gemessen (Wochenbericht) oder Standard. */
  share: number;
  shareMeasured: boolean;
}

export function itemAdRate(h: AdHistory, articleId: string | null, at: Date): ItemAdRate {
  const percent = offerPercentAt(h, articleId, at);
  const measured = adShareAt(h, articleId, at);
  const share = measured ?? AD_SALES_SHARE;
  return { rate: percent !== null ? (percent / 100) * share : null, percent, share, shareMeasured: measured !== null };
}

/** Beschriftung der Anzeigenzeile: Satz zum Verkaufszeitpunkt, sonst klar als Durchschnittsschaetzung. */
export function adLabel(items: ItemAdRate[], globalRate: number): { label: string; title: string } {
  const known = items.filter((i) => i.percent !== null);
  const fmt = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
  if (items.length > 0 && known.length === items.length) {
    const set = [...new Set(known.map((i) => i.percent as number))];
    const txt = set.map(fmt).join(" / ");
    const allMeasured = known.every((i) => i.shareMeasured);
    return {
      label: `Anzeigen (Satz ${txt} %)`,
      title: `Eingestellter Anzeigensatz des Artikels zum Verkaufszeitpunkt × Verkaufspreis, nur auf den Anteil der Verkäufe über Anzeigen (${allMeasured ? "laut eBay-Wochenbericht" : "Durchschnitt 92 %, Wochenbericht noch nicht da"}). eBay weist die Anzeige einer einzelnen Bestellung nicht zu.`,
    };
  }
  return { label: `Anzeigen (geschätzt, Ø ${fmt(globalRate * 100)} %)`, title: "Für diesen Artikel ist kein Satz zum Verkaufszeitpunkt gespeichert: Durchschnittssatz auf den Umsatz." };
}

export async function loadAdHistory(prisma: PrismaClient, now: Date = new Date()): Promise<AdHistory> {
  const rateRows = await prisma.adRate.findMany({ select: { articleId: true, rate: true, since: true }, orderBy: { since: "asc" } });
  const rates = new Map<string, { since: number; rate: number }[]>();
  for (const r of rateRows) {
    const l = rates.get(r.articleId) ?? [];
    l.push({ since: r.since.getTime(), rate: r.rate });
    rates.set(r.articleId, l);
  }
  const from = new Date(now.getTime() - 120 * 86_400_000);
  const weekRows = await prisma.adWeek.findMany({ where: { weekEnd: { gte: from } }, include: { rows: { select: { articleId: true, adSold: true, organicSold: true } } } });
  const weeks = weekRows.map((w) => {
    const share = new Map<string, number>();
    for (const r of w.rows) {
      const tot = r.adSold + r.organicSold;
      if (r.articleId && tot > 0) share.set(r.articleId, r.adSold / tot);
    }
    // weekStart = Montag 12:00 UTC (Berliner Tag): die Woche laeuft von Montag 0 Uhr bis zum naechsten Montag 0 Uhr.
    const start = w.weekStart.getTime() - 12 * 3_600_000;
    return { start, end: start + 7 * 86_400_000, share };
  });
  return { rates, weeks };
}
