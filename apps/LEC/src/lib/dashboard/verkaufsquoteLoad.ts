import type { PrismaClient } from "@prisma/client";
import { spielVonName, type Spiel } from "../parsing/cardFilter";
import { baueKurve, berechneVerkaufsquote, kurvenFehler, type KurvenPunkt, type QuoteArtikel, type VerkaufsquoteErgebnis } from "./verkaufsquote";

const ITEM_RE = /^\d{9,14}$/;

export interface VerkaufsquoteDaten extends VerkaufsquoteErgebnis {
  kurvenPunkte: number;
  kurvenFehler: { median: number; p90: number; n: number } | null;
  /** Ältestes und jüngstes exakt bekanntes Einstelldatum (Bereich der Schätzung). */
  kurveVon: Date | null;
  kurveBis: Date | null;
}

/** Liest Artikel, Angebotsnummern und Verkäufe (nur lesen); gemeinsame Grundlage für Verkaufsquote und Ladenhüter-Filter. */
export async function ladeQuoteBasis(prisma: PrismaClient, spiel: Spiel | null = null) {
  const [alleArtikel, facts, adRows, sales] = await Promise.all([
    prisma.article.findMany({
      where: { isCard: true },
      select: { id: true, packQty: true, nameRaw: true, cardType: true, stock: true, hidden: true, ebayEndedAt: true, delistMarkedAt: true, ebayItemId: true, ebayListedAt: true, ebayPrice: true, currentVk: true },
    }),
    prisma.ebayListingFact.findMany({ where: { articleId: { not: null } }, select: { articleId: true, ebayItemId: true } }),
    prisma.adReportRow.findMany({ where: { articleId: { not: null } }, select: { articleId: true, itemId: true }, distinct: ["articleId", "itemId"] }),
    prisma.sale.findMany({ select: { articleId: true, soldAt: true, unitPrice: true } }),
  ]);

  const articles = spiel ? alleArtikel.filter((a) => spielVonName(a.nameRaw) === spiel) : alleArtikel;
  const ids = new Map<string, Set<string>>();
  const add = (articleId: string | null, itemId: string | null) => {
    if (!articleId || !itemId || !ITEM_RE.test(itemId)) return;
    (ids.get(articleId) ?? ids.set(articleId, new Set()).get(articleId)!).add(itemId);
  };
  for (const a of articles) add(a.id, a.ebayItemId);
  for (const f of facts) add(f.articleId, f.ebayItemId);
  for (const r of adRows) add(r.articleId, r.itemId);

  const verk = new Map<string, { at: Date[]; preise: number[] }>();
  for (const s of sales) {
    const e = verk.get(s.articleId) ?? verk.set(s.articleId, { at: [], preise: [] }).get(s.articleId)!;
    e.at.push(s.soldAt);
    if (s.unitPrice > 0) e.preise.push(s.unitPrice);
  }

  const punkte: KurvenPunkt[] = [];
  for (const a of articles) {
    if (a.ebayListedAt && a.ebayItemId && ITEM_RE.test(a.ebayItemId)) punkte.push({ itemId: Number(a.ebayItemId), ms: a.ebayListedAt.getTime() });
  }

  const median = (xs: number[]) => {
    if (!xs.length) return null;
    const s = [...xs].sort((x, y) => x - y);
    return s[Math.floor((s.length - 1) / 2)];
  };
  const eingabe: QuoteArtikel[] = articles.map((a) => {
    const v = verk.get(a.id);
    return {
      id: a.id,
      preis: a.ebayPrice ?? a.currentVk ?? median(v?.preise ?? []),
      startExakt: a.ebayListedAt,
      itemIds: [...(ids.get(a.id) ?? [])],
      verkaeufe: v?.at ?? [],
    };
  });

  const kurve = baueKurve(punkte);
  return { articles, eingabe, kurve, punkte };
}

/** Liest Artikel, Angebotsnummern und Verkäufe (nur lesen) und rechnet die Verkaufsquote. */
export async function loadVerkaufsquote(prisma: PrismaClient, now: Date = new Date(), spiel: Spiel | null = null): Promise<VerkaufsquoteDaten> {
  const { eingabe, kurve, punkte } = await ladeQuoteBasis(prisma, spiel);
  const ms = punkte.map((p) => p.ms);
  return {
    ...berechneVerkaufsquote(eingabe, kurve, now),
    kurvenPunkte: punkte.length,
    kurvenFehler: kurvenFehler(punkte, Math.max(1, Math.floor(punkte.length / 200))),
    kurveVon: ms.length ? new Date(Math.min(...ms)) : null,
    kurveBis: ms.length ? new Date(Math.max(...ms)) : null,
  };
}
