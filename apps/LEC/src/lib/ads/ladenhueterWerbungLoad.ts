import type { PrismaClient } from "@prisma/client";
import { dayKey, weekStartKey } from "../orders/days";
import { ABVERKAUF_ARTIKEL, ladenhueterTestArm } from "./abverkaufMindestsatz";
import { currentRate, loadRateHistory } from "./rates";
import { ersteWoche, summiereWochen, TEST_START, wochenListe, type WerbeZeile, type WochenSumme } from "./ladenhueterWerbung";

/** Lädt die Wochenzeilen der Ladenhüter in einem Rutsch (eine Abfrage für alle Artikel, nur Datenbank, nie eBay). */

export interface LadenhueterArtikel {
  articleId: string;
  name: string;
  arm: 15 | 20;
  /** Eingestellter Satz heute in Prozent. */
  satz: number;
  preis: number | null;
  /** Zahlen der Wochen ab der Startwoche (die Startwoche zählt ganz, Wochenzahlen lassen sich nicht auf Tage teilen). */
  impressions: number;
  klicks: number;
  verkaeufe: number;
}

export interface LadenhueterWerbung {
  start: string;
  anzahl: number;
  wochen: Record<"15" | "20", WochenSumme[]>;
  artikel: LadenhueterArtikel[];
}

export async function loadLadenhueterWerbung(prisma: PrismaClient, now: Date = new Date()): Promise<LadenhueterWerbung> {
  const ids = [...ABVERKAUF_ARTIKEL];
  const startMontag = weekStartKey(TEST_START);
  const von = ersteWoche(startMontag);
  const bis = weekStartKey(dayKey(now.toISOString()));
  const [weeks, rows, history, arts] = await Promise.all([
    prisma.adWeek.findMany({ select: { id: true, weekStart: true } }),
    prisma.adWeekRow.findMany({
      where: { articleId: { in: ids } },
      select: { weekId: true, articleId: true, price: true, adImpressions: true, adClicks: true, adSold: true, organicSold: true, organicImpressions: true, adRevenue: true, adFees: true, rate: true },
    }),
    loadRateHistory(prisma),
    prisma.article.findMany({ where: { id: { in: ids } }, select: { id: true, nameRaw: true, ebayPrice: true, currentVk: true } }),
  ]);
  const weekKey = new Map(weeks.map((w) => [w.id, dayKey(w.weekStart.toISOString())]));
  const gespeichert = new Set(weekKey.values());
  const zeilen: WerbeZeile[] = [];
  for (const r of rows) {
    const k = weekKey.get(r.weekId);
    if (!k || !r.articleId) continue;
    zeilen.push({ ...r, articleId: r.articleId, weekKey: k });
  }
  const liste = wochenListe(von, bis);
  const nachArm = (arm: 15 | 20) => zeilen.filter((z) => ladenhueterTestArm(z.articleId) === arm);
  const wochen = { "15": summiereWochen(nachArm(15), liste, gespeichert), "20": summiereWochen(nachArm(20), liste, gespeichert) };

  const seit = new Map<string, { i: number; c: number; s: number }>();
  for (const z of zeilen) {
    if (z.weekKey < startMontag) continue;
    const a = seit.get(z.articleId) ?? { i: 0, c: 0, s: 0 };
    a.i += z.adImpressions + z.organicImpressions;
    a.c += z.adClicks;
    a.s += z.adSold + z.organicSold;
    seit.set(z.articleId, a);
  }
  const info = new Map(arts.map((a) => [a.id, a]));
  const artikel: LadenhueterArtikel[] = ids.map((id) => {
    const a = info.get(id);
    const s = seit.get(id);
    return {
      articleId: id,
      name: a?.nameRaw ?? id,
      arm: ladenhueterTestArm(id),
      satz: currentRate(history.get(id)).rate,
      preis: a?.ebayPrice ?? a?.currentVk ?? null,
      impressions: s?.i ?? 0,
      klicks: s?.c ?? 0,
      verkaeufe: s?.s ?? 0,
    };
  });
  return { start: TEST_START, anzahl: ids.length, wochen, artikel };
}
