import type { PrismaClient } from "@prisma/client";
import { setRateStats, sumStats, type WeekStats } from "../ads/weeks";
import { istPrivatTitel } from "./regel";

/**
 * Einmalige Nachziehung (Chris, 23.12.2026): Privatangebote (nicht Sammelkarten) zählen nicht in die Anzeigen-Summen. Neue Wochen und Berichte
 * schließen sie schon beim Speichern aus; diese Funktion rechnet die schon gespeicherten Wochensummen (AdWeek) und 14-Tage-Berichte (AdReport)
 * ohne sie neu. Die Rohzeilen bleiben gespeichert, nur ihr Artikelbezug fällt weg. Erkannt wird am Titel (Wochenzeilen, Artikel); Wiederholen ändert nichts mehr.
 */
export const BEREINIGUNG_KEY = "ads.privatBereinigt.v1";

export async function bereinigePrivatAnzeigen(prisma: PrismaClient): Promise<{ wochen: number; berichte: number; privateAngebote: number } | null> {
  if (await prisma.appSetting.findUnique({ where: { key: BEREINIGUNG_KEY } })) return null;

  const [wochenZeilen, artikel] = await Promise.all([
    prisma.adWeekRow.findMany({ select: { itemId: true, title: true } }),
    prisma.article.findMany({ where: { ebayItemId: { not: null } }, select: { ebayItemId: true, nameRaw: true, isCard: true } }),
  ]);
  const privat = new Set<string>();
  for (const z of wochenZeilen) if (z.title && istPrivatTitel(z.title)) privat.add(z.itemId);
  for (const a of artikel) if (a.ebayItemId && !a.isCard && istPrivatTitel(a.nameRaw)) privat.add(a.ebayItemId);

  let wochen = 0;
  const weeks = await prisma.adWeek.findMany({ include: { rows: true } });
  for (const w of weeks) {
    const sind = w.rows.filter((r) => privat.has(r.itemId));
    if (sind.length === 0) continue;
    const zaehlend = w.rows.filter((r) => !privat.has(r.itemId));
    const totals: WeekStats = sumStats(zaehlend);
    const rates = setRateStats(zaehlend);
    await prisma.adWeek.update({ where: { id: w.id }, data: { offers: zaehlend.length, ...totals, rateMin: rates.min, rateMax: rates.max, rateAvg: rates.avg } });
    await prisma.adWeekRow.updateMany({ where: { id: { in: sind.map((r) => r.id) } }, data: { articleId: null } });
    wochen++;
  }

  let berichte = 0;
  const reports = await prisma.adReport.findMany({ include: { rows: true } });
  for (const r of reports) {
    const sind = r.rows.filter((x) => privat.has(x.itemId));
    if (sind.length === 0) continue;
    const s = sind.reduce(
      (a, x) => ({
        adImpressions: a.adImpressions + x.adImpressions,
        adClicks: a.adClicks + x.adClicks,
        adSold: a.adSold + x.adSold,
        organicSold: a.organicSold + x.organicSold,
        organicImpressions: a.organicImpressions + x.organicImpressions,
        adRevenue: a.adRevenue + x.adRevenue,
        adFees: a.adFees + x.adFees,
        organicRevenue: a.organicRevenue + x.organicSold * (x.price ?? 0),
      }),
      { adImpressions: 0, adClicks: 0, adSold: 0, organicSold: 0, organicImpressions: 0, adRevenue: 0, adFees: 0, organicRevenue: 0 },
    );
    const nennerAlt = r.measuredAdRate && r.measuredAdRate > 0 ? r.adFees / r.measuredAdRate : null;
    const adRevenue = Math.max(0, Math.round((r.adRevenue - s.adRevenue) * 100) / 100);
    const adFees = Math.max(0, Math.round((r.adFees - s.adFees) * 100) / 100);
    const nenner = nennerAlt !== null ? nennerAlt - s.adRevenue - s.organicRevenue : null;
    await prisma.adReport.update({
      where: { id: r.id },
      data: {
        adImpressions: Math.max(0, r.adImpressions - s.adImpressions),
        adClicks: Math.max(0, r.adClicks - s.adClicks),
        adSold: Math.max(0, r.adSold - s.adSold),
        organicSold: Math.max(0, r.organicSold - s.organicSold),
        organicImpressions: Math.max(0, r.organicImpressions - s.organicImpressions),
        adRevenue,
        adFees,
        measuredAdRate: nenner !== null && nenner > 0 ? adFees / nenner : r.measuredAdRate,
        roas: adFees > 0 ? adRevenue / adFees : null,
      },
    });
    await prisma.adReportRow.updateMany({ where: { id: { in: sind.map((x) => x.id) } }, data: { articleId: null } });
    berichte++;
  }

  await prisma.appSetting.upsert({ where: { key: BEREINIGUNG_KEY }, create: { key: BEREINIGUNG_KEY, value: new Date().toISOString() }, update: { value: new Date().toISOString() } });
  return { wochen, berichte, privateAngebote: privat.size };
}
