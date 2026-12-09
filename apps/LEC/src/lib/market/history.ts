import type { PrismaClient } from "@prisma/client";
import { marketValueOf } from "../dashboard/marketComparison";
import { priceMove } from "./marketCheck";

/**
 * Marktwert-Verlauf je Tag (Chris 09.12.2026: „ich bekomme die Meldung, dass sich MWs geändert haben, aber es müsste dafür noch eine Historie
 * geben, damit ich sehe, ob es starke Änderungen waren“). Quelle: `MarketPriceHistory`, eine Zeile je Artikel und Preisführer-Stand.
 * Verglichen wird der Cardmarket-Marktwert des Artikels (wie im Sortiment, aber ohne EK-Anteil, damit nur der Markt zählt) gegen den
 * vorigen Stand. Gezeigt werden Änderungen ab `minPct` und ab `minEur`, damit Cent-Schwankungen billiger Karten nicht die Liste füllen.
 */

export const MW_MIN_PCT = 0.1;
export const MW_MIN_EUR = 0.3;

export interface HistRow {
  articleId: string;
  at: Date;
  priceFrom: number | null;
  priceTrend: number | null;
  priceAvg1: number | null;
  priceAvg7: number | null;
  priceAvg30: number | null;
}

export interface MwArtikel {
  id: string;
  name: string;
  packQty: number;
  stock: number;
}

export interface MwAenderung {
  articleId: string;
  name: string;
  stock: number;
  vorher: number;
  nachher: number;
  /** nachher / vorher − 1 */
  pct: number;
  /** Trend gegen Ø 30 Tage über der Meldeschwelle (25 %): diese Karte kam als Meldung bzw. in den Morgenbericht. */
  gemeldet: boolean;
}

export interface MwTag {
  day: string;
  aenderungen: MwAenderung[];
  hoch: number;
  runter: number;
}

const berlinDay = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(d);

const mwOf = (r: HistRow, pack: number) =>
  marketValueOf({ priceFrom: r.priceFrom, priceTrend: r.priceTrend, priceAvg1: r.priceAvg1, priceAvg7: r.priceAvg7, priceAvg30: r.priceAvg30, available: null, fetchedAt: r.at, matchQuality: "eindeutig" }, pack);

/** Reine Rechnung: je Artikel die Stände zeitlich ordnen, je Stand gegen den vorigen vergleichen, nach Berliner Tag gruppieren (neuester zuerst). */
export function mwVerlauf(rows: HistRow[], articles: MwArtikel[], ab: string, opts: { minPct?: number; minEur?: number } = {}): MwTag[] {
  const minPct = opts.minPct ?? MW_MIN_PCT;
  const minEur = opts.minEur ?? MW_MIN_EUR;
  const byId = new Map(articles.map((a) => [a.id, a]));
  const perArticle = new Map<string, HistRow[]>();
  for (const r of rows) {
    if (!byId.has(r.articleId)) continue;
    const l = perArticle.get(r.articleId) ?? [];
    l.push(r);
    perArticle.set(r.articleId, l);
  }
  const days = new Map<string, MwAenderung[]>();
  for (const [id, list] of perArticle) {
    const a = byId.get(id)!;
    list.sort((x, y) => x.at.getTime() - y.at.getTime());
    for (let i = 1; i < list.length; i++) {
      const day = berlinDay(list[i].at);
      if (day < ab) continue;
      const v0 = mwOf(list[i - 1], a.packQty);
      const v1 = mwOf(list[i], a.packQty);
      if (v0 == null || v1 == null || v0 <= 0) continue;
      const pct = v1 / v0 - 1;
      if (Math.abs(pct) < minPct || Math.abs(v1 - v0) < minEur) continue;
      const q = list[i];
      const gemeldet = priceMove({ priceFrom: q.priceFrom, priceTrend: q.priceTrend, priceAvg1: q.priceAvg1, priceAvg7: q.priceAvg7, priceAvg30: q.priceAvg30, available: null, fetchedAt: q.at, matchQuality: "eindeutig" }, a.packQty) !== null;
      const l = days.get(day) ?? [];
      l.push({ articleId: id, name: a.name, stock: a.stock, vorher: Math.round(v0 * 100) / 100, nachher: Math.round(v1 * 100) / 100, pct, gemeldet });
      days.set(day, l);
    }
  }
  return [...days.entries()]
    .sort((x, y) => y[0].localeCompare(x[0]))
    .map(([day, l]) => {
      l.sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct));
      return { day, aenderungen: l, hoch: l.filter((x) => x.pct > 0).length, runter: l.filter((x) => x.pct < 0).length };
    });
}

/** Verlauf der letzten `days` Tage für Karten mit Bestand (wie die Meldungen), aus der Datenbank. */
export async function loadMwVerlauf(prisma: PrismaClient, now: Date = new Date(), days = 14): Promise<MwTag[]> {
  const ab = berlinDay(new Date(now.getTime() - (days - 1) * 86_400_000));
  // Einen Tag mehr laden, damit der erste Tag im Fenster einen Vorgänger hat.
  const since = new Date(now.getTime() - (days + 3) * 86_400_000);
  const [articles, rows] = await Promise.all([
    prisma.article.findMany({ where: { isCard: true, active: true, hidden: false, stock: { gt: 0 } }, select: { id: true, nameRaw: true, packQty: true, stock: true } }),
    prisma.marketPriceHistory.findMany({ where: { at: { gte: since } }, select: { articleId: true, at: true, priceFrom: true, priceTrend: true, priceAvg1: true, priceAvg7: true, priceAvg30: true } }),
  ]);
  return mwVerlauf(rows, articles.map((a) => ({ id: a.id, name: a.nameRaw.replace(/^Yu-Gi-Oh!\s*/i, ""), packQty: a.packQty, stock: a.stock })), ab);
}
