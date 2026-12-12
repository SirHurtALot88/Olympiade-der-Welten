import type { PrismaClient } from "@prisma/client";
import { marketValueOf } from "../dashboard/marketComparison";
import { priceMove } from "./marketCheck";

/**
 * Marktwert-Verlauf je Tag (Chris 09.12.2026: „ich bekomme die Meldung, dass sich MWs geändert haben, aber es müsste dafür noch eine Historie
 * geben, damit ich sehe, ob es starke Änderungen waren“). Quelle: `MarketPriceHistory`, eine Zeile je Artikel und Preisführer-Stand.
 * Verglichen wird der Marktwert des Artikels gegen den vorigen Stand, und zwar DERSELBE Marktwert wie im Sortiment/Drawer (Chris 09.12.:
 * „der MW weicht hier ab“): Cardmarket-Werte mit Zustandsfaktor plus letzter EK bzw. Ø EK doppelt (`marketValueOf`). Ohne EK-Angaben
 * (`MwArtikel.ek`/`avgEk` fehlen) zählt nur der Markt. Gezeigt werden Änderungen ab `minPct` und ab `minEur`, damit Cent-Schwankungen billiger Karten nicht die Liste füllen.
 */

export const MW_MIN_PCT = 0.1;
export const MW_MIN_EUR = 0.3;
/** Ab dieser Änderung (80 %) ist es meist eine falsche Cardmarket-Zuordnung: erst prüfen, kein VK-Vorschlag. */
export const MW_PRUEF_PCT = 0.8;
/** Renner mit Bestand 0 gehören auch in den Verlauf: mindestens so viele Verkäufe in 365 Tagen (wie `RENNER_MIN_STUECK`). */
export const MW_RENNER_MIN_STUECK = 4;

/** Prüf-Kennzeichen: Änderung um mindestens 80 % in eine Richtung. */
export const istPruefen = (pct: number): boolean => Math.abs(pct) >= MW_PRUEF_PCT - 1e-9;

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
  /** Letzter EK (Artikelstamm), Ø EK aus den Verkäufen und Zustandsfaktor: wie im Sortiment in den Marktwert. */
  ek?: number | null;
  avgEk?: number | null;
  faktor?: number;
}

/** EK-Angaben je Artikel für denselben Marktwert wie im Sortiment. */
export type MwEkAngaben = ReadonlyMap<string, Pick<MwArtikel, "ek" | "avgEk" | "faktor">>;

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
  /** nachher − vorher in € (je Artikel). */
  diffEur: number;
  /** Trend gegen Ø 30 Tage als Bruch (0,31 = +31 %), null ohne Ø 30; die bisherige Meldezahl, nur zur Anzeige. */
  trend: number | null;
  /** Änderung ab 80 %: erst prüfen (evtl. falsche Zuordnung), kein VK-Vorschlag. */
  pruefen: boolean;
}

export interface MwTag {
  day: string;
  aenderungen: MwAenderung[];
  hoch: number;
  runter: number;
}

const berlinDay = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(d);

const mwOf = (r: HistRow, a: MwArtikel) =>
  marketValueOf({ priceFrom: r.priceFrom, priceTrend: r.priceTrend, priceAvg1: r.priceAvg1, priceAvg7: r.priceAvg7, priceAvg30: r.priceAvg30, available: null, fetchedAt: r.at, matchQuality: "eindeutig" }, a.packQty, a.ek ?? null, a.faktor ?? 1, a.avgEk ?? null);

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
      const v0 = mwOf(list[i - 1], a);
      const v1 = mwOf(list[i], a);
      if (v0 == null || v1 == null || v0 <= 0) continue;
      const pct = v1 / v0 - 1;
      if (Math.abs(pct) < minPct || Math.abs(v1 - v0) < minEur) continue;
      const q = list[i];
      const gemeldet = priceMove({ priceFrom: q.priceFrom, priceTrend: q.priceTrend, priceAvg1: q.priceAvg1, priceAvg7: q.priceAvg7, priceAvg30: q.priceAvg30, available: null, fetchedAt: q.at, matchQuality: "eindeutig" }, a.packQty) !== null;
      const l = days.get(day) ?? [];
      const trend = q.priceTrend != null && q.priceAvg30 != null && q.priceTrend > 0 && q.priceAvg30 > 0 ? q.priceTrend / q.priceAvg30 - 1 : null;
      l.push({ articleId: id, name: a.name, stock: a.stock, vorher: Math.round(v0 * 100) / 100, nachher: Math.round(v1 * 100) / 100, pct, gemeldet, diffEur: Math.round((v1 - v0) * 100) / 100, trend, pruefen: istPruefen(pct) });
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

/**
 * Kurve je Artikel: der Marktwert am Ende jedes Berliner Tages ab `ab` (alt → neu), nur für die Artikel in `ids`.
 * Für die Mini-Kurve „14 Tage“ in der Marktliste.
 */
export function mwKurven(rows: HistRow[], articles: MwArtikel[], ab: string, ids: ReadonlySet<string>): Map<string, number[]> {
  const byId = new Map(articles.map((a) => [a.id, a]));
  const perDay = new Map<string, Map<string, { at: number; v: number }>>();
  for (const r of rows) {
    const a = byId.get(r.articleId);
    if (!a || !ids.has(r.articleId)) continue;
    const day = berlinDay(r.at);
    if (day < ab) continue;
    const v = mwOf(r, a);
    if (v == null) continue;
    const m = perDay.get(r.articleId) ?? new Map();
    const cur = m.get(day);
    if (!cur || cur.at < r.at.getTime()) m.set(day, { at: r.at.getTime(), v });
    perDay.set(r.articleId, m);
  }
  const out = new Map<string, number[]>();
  for (const [id, m] of perDay) out.set(id, [...m.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([, x]) => Math.round(x.v * 100) / 100));
  return out;
}

/**
 * Gesammelte Änderungen (Chris 09.12.2026: „die MW-Changes gesammelt pro Woche, von mir aus auch 14 Tage, keine Artikel doppelt; man
 * muss Artikel dismissen können“): je Artikel EINE Zeile, MW alt = letzter Stand vor dem Fenster (bzw. vor dem Tag des Abhakens, wenn
 * später), MW neu = jüngster Stand. Abgehakt heißt „gecheckt“: der Artikel kommt erst wieder, wenn sich der Marktwert danach erneut um
 * `minPct` und `minEur` bewegt. `gecheckt` = Artikel → Berliner Tag des Abhakens (bzw. des gesetzten VK).
 */
export function mwSammlung(
  rows: HistRow[],
  articles: MwArtikel[],
  ab: string,
  gecheckt: ReadonlyMap<string, string> = new Map(),
  opts: { minPct?: number; minEur?: number } = {},
): MwSammelAenderung[] {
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
  const out: MwSammelAenderung[] = [];
  for (const [id, list] of perArticle) {
    const a = byId.get(id)!;
    list.sort((x, y) => x.at.getTime() - y.at.getTime());
    const g = gecheckt.get(id);
    // Basis: letzter Stand VOR dem Fenster; nach dem Abhaken der letzte Stand bis einschließlich zu diesem Tag.
    let basis = -1;
    for (let i = 0; i < list.length; i++) {
      const day = berlinDay(list[i].at);
      if (day < ab || (g !== undefined && day <= g)) basis = i;
    }
    if (basis === -1) {
      if (g !== undefined) continue;
      basis = 0;
    }
    const last = list.length - 1;
    if (last <= basis || berlinDay(list[last].at) < ab) continue;
    const v0 = mwOf(list[basis], a);
    const v1 = mwOf(list[last], a);
    if (v0 == null || v1 == null || v0 <= 0) continue;
    const pct = v1 / v0 - 1;
    if (Math.abs(pct) < minPct || Math.abs(v1 - v0) < minEur) continue;
    const q = list[last];
    const gemeldet = priceMove({ priceFrom: q.priceFrom, priceTrend: q.priceTrend, priceAvg1: q.priceAvg1, priceAvg7: q.priceAvg7, priceAvg30: q.priceAvg30, available: null, fetchedAt: q.at, matchQuality: "eindeutig" }, a.packQty) !== null;
    const trend = q.priceTrend != null && q.priceAvg30 != null && q.priceTrend > 0 && q.priceAvg30 > 0 ? q.priceTrend / q.priceAvg30 - 1 : null;
    out.push({
      articleId: id,
      name: a.name,
      stock: a.stock,
      vorher: Math.round(v0 * 100) / 100,
      nachher: Math.round(v1 * 100) / 100,
      pct,
      gemeldet,
      diffEur: Math.round((v1 - v0) * 100) / 100,
      trend,
      pruefen: istPruefen(pct),
      vorherTag: berlinDay(list[basis].at),
      nachherTag: berlinDay(q.at),
    });
  }
  return out.sort((x, y) => Math.abs(y.diffEur) - Math.abs(x.diffEur));
}

export interface MwSammelAenderung extends MwAenderung {
  /** Berliner Tag des Stands „MW alt“ (vor dem Fenster bzw. am Tag des Abhakens). */
  vorherTag: string;
  /** Berliner Tag des jüngsten Stands. */
  nachherTag: string;
}

export interface MwVerlaufDaten {
  tage: MwTag[];
  kurven: Map<string, number[]>;
  /** Je Artikel eine Zeile über das ganze Fenster (ohne abgehakte, bis sie sich erneut bewegen). */
  gesammelt: MwSammelAenderung[];
}

/** Verlauf der letzten `days` Tage für Karten mit Bestand und für leere Renner (mindestens 4 Verkäufe in 365 Tagen), aus der Datenbank. */
export async function loadMwVerlaufDaten(prisma: PrismaClient, now: Date = new Date(), days = 14, ekVon?: MwEkAngaben, gecheckt?: ReadonlyMap<string, string>): Promise<MwVerlaufDaten> {
  const ab = berlinDay(new Date(now.getTime() - (days - 1) * 86_400_000));
  // Einen Tag mehr laden, damit der erste Tag im Fenster einen Vorgänger hat.
  const since = new Date(now.getTime() - (days + 10) * 86_400_000);
  const sold = await prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: new Date(now.getTime() - 365 * 86_400_000) } }, _sum: { qty: true } });
  const rennerIds = sold.filter((s) => (s._sum.qty ?? 0) >= MW_RENNER_MIN_STUECK).map((s) => s.articleId);
  const [articles, rows] = await Promise.all([
    prisma.article.findMany({ where: { isCard: true, active: true, hidden: false, OR: [{ stock: { gt: 0 } }, { id: { in: rennerIds } }] }, select: { id: true, nameRaw: true, packQty: true, stock: true } }),
    prisma.marketPriceHistory.findMany({ where: { at: { gte: since } }, select: { articleId: true, at: true, priceFrom: true, priceTrend: true, priceAvg1: true, priceAvg7: true, priceAvg30: true } }),
  ]);
  const arts: MwArtikel[] = articles.map((a) => ({ id: a.id, name: a.nameRaw.replace(/^Yu-Gi-Oh!\s*/i, ""), packQty: a.packQty, stock: a.stock, ...ekVon?.get(a.id) }));
  const tage = mwVerlauf(rows, arts, ab);
  const gesammelt = mwSammlung(rows, arts, ab, gecheckt);
  const ids = new Set([...tage.flatMap((t) => t.aenderungen.map((x) => x.articleId)), ...gesammelt.map((x) => x.articleId)]);
  return { tage, kurven: mwKurven(rows, arts, ab, ids), gesammelt };
}

/** Verlauf der letzten `days` Tage (ohne Kurven), aus der Datenbank. */
export async function loadMwVerlauf(prisma: PrismaClient, now: Date = new Date(), days = 14): Promise<MwTag[]> {
  return (await loadMwVerlaufDaten(prisma, now, days)).tage;
}
