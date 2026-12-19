import type { PrismaClient } from "@prisma/client";
import { isPokemonArticleName } from "../parsing/cardFilter";
import { schlageVor, type SonstigesVorschlag } from "./regel";

const TAG = 86_400_000;

export interface SonstigesZeile extends SonstigesVorschlag {
  articleId: string;
  name: string;
  itemId: string | null;
  bestand: number;
  preis: number | null;
  ek: number | null;
  verkauft30: number;
  verkauft90: number;
  verkauft365: number;
  letzterVerkauf: Date | null;
  eingestelltAm: Date | null;
  tageOhneVerkauf: number | null;
  bezug: "Verkauf" | "Einstellen" | null;
  tageSeitPreisaenderung: number | null;
  satz: number | null;
  satzQuelle: "LEC" | "eBay" | null;
  anzeigenImpressions: number | null;
  anzeigenKlicks: number | null;
  anzeigenVerkauft: number | null;
  berichtTage: number | null;
}

/**
 * Aktive Artikel, die nicht zu Yu-Gi-Oh gehören: Billbee-Artikel ohne Kartenmarker (isCard=false) und Pokémon (werden im Kartensortiment ausgeblendet).
 * Aktiv = bei eBay als aktiv gemeldet, oder (noch ohne eBay-Meldung) mit Bestand. Nur lesen.
 * `liveSaetze`: Satz je eBay-Angebotsnummer aus der laufenden Kampagne (falls abrufbar), sonst nur der in LEC gespeicherte Satz.
 */
export async function ladeSonstiges(prisma: PrismaClient, now: Date = new Date(), liveSaetze: Map<string, number | null> | null = null): Promise<SonstigesZeile[]> {
  const kandidaten = await prisma.article.findMany({
    where: { OR: [{ isCard: false, hidden: false }, { nameRaw: { contains: "okemon" } }, { nameRaw: { contains: "okémon" } }] },
    select: { id: true, nameRaw: true, isCard: true, stock: true, active: true, hidden: true, ebayItemId: true, ebayActive: true, ebayPrice: true, currentVk: true, currentEk: true, ebayListedAt: true },
  });
  const artikel = kandidaten.filter((a) => {
    if (a.isCard && !isPokemonArticleName(a.nameRaw)) return false;
    if (!a.active) return false;
    return a.ebayActive === true || (a.ebayActive === null && a.stock > 0);
  });
  const ids = artikel.map((a) => a.id);
  if (ids.length === 0) return [];
  const seit365 = new Date(now.getTime() - 365 * TAG);
  const [verkaeufe, aenderungen, saetze, berichte] = await Promise.all([
    prisma.sale.findMany({ where: { articleId: { in: ids } }, select: { articleId: true, soldAt: true, qty: true } }),
    prisma.priceChange.groupBy({ by: ["articleId"], where: { articleId: { in: ids } }, _max: { at: true } }),
    prisma.adRate.findMany({ where: { articleId: { in: ids } }, orderBy: [{ since: "asc" }, { id: "asc" }], select: { articleId: true, rate: true } }),
    prisma.adReportRow.findMany({
      where: { articleId: { in: ids } },
      orderBy: { report: { periodEnd: "desc" } },
      select: { articleId: true, adImpressions: true, adClicks: true, adSold: true, organicSold: true, report: { select: { periodStart: true, periodEnd: true } } },
    }),
  ]);
  const verkJe = new Map<string, { qty30: number; qty90: number; qty365: number; letzter: Date | null }>();
  for (const v of verkaeufe) {
    const e = verkJe.get(v.articleId) ?? verkJe.set(v.articleId, { qty30: 0, qty90: 0, qty365: 0, letzter: null }).get(v.articleId)!;
    const alter = now.getTime() - v.soldAt.getTime();
    if (alter <= 30 * TAG) e.qty30 += v.qty;
    if (alter <= 90 * TAG) e.qty90 += v.qty;
    if (v.soldAt >= seit365) e.qty365 += v.qty;
    if (!e.letzter || v.soldAt > e.letzter) e.letzter = v.soldAt;
  }
  const letzteAenderung = new Map(aenderungen.map((a) => [a.articleId, a._max.at]));
  const lecSatz = new Map<string, number>();
  for (const s of saetze) lecSatz.set(s.articleId, s.rate);
  const bericht = new Map<string, (typeof berichte)[number]>();
  for (const b of berichte) if (b.articleId && !bericht.has(b.articleId)) bericht.set(b.articleId, b);

  const zeilen: SonstigesZeile[] = artikel.map((a) => {
    const v = verkJe.get(a.id);
    const letzter = v?.letzter ?? null;
    const bezugsTag = letzter ?? a.ebayListedAt ?? null;
    const tageOhne = bezugsTag ? Math.max(0, Math.floor((now.getTime() - bezugsTag.getTime()) / TAG)) : null;
    const aenderung = letzteAenderung.get(a.id) ?? null;
    const tageAenderung = aenderung ? Math.floor((now.getTime() - aenderung.getTime()) / TAG) : null;
    const preis = a.ebayPrice ?? (a.currentVk && a.currentVk > 0 ? a.currentVk : null);
    const ek = a.currentEk && a.currentEk > 0 ? a.currentEk : null;
    const live = a.ebayItemId && liveSaetze ? (liveSaetze.get(a.ebayItemId) ?? null) : null;
    const satz = lecSatz.get(a.id) ?? live;
    const b = bericht.get(a.id);
    const vorschlag = schlageVor({ preis, ek, bestand: a.stock, tageOhneVerkauf: tageOhne, tageSeitPreisaenderung: tageAenderung, satz });
    return {
      articleId: a.id,
      name: a.nameRaw,
      itemId: a.ebayItemId,
      bestand: a.stock,
      preis,
      ek,
      verkauft30: v?.qty30 ?? 0,
      verkauft90: v?.qty90 ?? 0,
      verkauft365: v?.qty365 ?? 0,
      letzterVerkauf: letzter,
      eingestelltAm: a.ebayListedAt,
      tageOhneVerkauf: tageOhne,
      bezug: letzter ? "Verkauf" : a.ebayListedAt ? "Einstellen" : null,
      tageSeitPreisaenderung: tageAenderung,
      satz,
      satzQuelle: lecSatz.has(a.id) ? "LEC" : live !== null ? "eBay" : null,
      anzeigenImpressions: b ? b.adImpressions : null,
      anzeigenKlicks: b ? b.adClicks : null,
      anzeigenVerkauft: b ? b.adSold : null,
      berichtTage: b ? Math.max(1, Math.round((b.report.periodEnd.getTime() - b.report.periodStart.getTime()) / TAG)) : null,
      ...vorschlag,
    };
  });
  // Längste Flaute zuerst; Artikel ohne bekanntes Datum ans Ende.
  return zeilen.sort((x, y) => (y.tageOhneVerkauf ?? -1) - (x.tageOhneVerkauf ?? -1));
}
