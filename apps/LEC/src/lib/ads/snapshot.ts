import type { PrismaClient } from "@prisma/client";
import { summarizeCampaign, type CampaignReport } from "../traffic/campaign";

const round2 = (n: number) => Math.round(n * 100) / 100;
const CHUNK = 400;

/**
 * Speichert den Kampagnenbericht als Schnappschuss (AdReport mit AdReportRow je Angebot). Gleicher Zeitraum erneut = der alte Schnappschuss wird ersetzt.
 * `articleOf` ordnet die eBay-Artikelnummer dem Artikel zu (aus der Zuordnung des Imports). Gibt die ID des neuen Schnappschusses zurück.
 */
export async function saveAdSnapshot(prisma: PrismaClient, report: CampaignReport, articleOf: Map<string, string>, now: Date = new Date()): Promise<string> {
  const periodEnd = report.periodEnd ?? now;
  const periodStart = report.periodStart ?? periodEnd;
  const sum = summarizeCampaign(report);
  await prisma.adReport.deleteMany({ where: { periodStart, periodEnd } });
  const created = await prisma.adReport.create({
    data: {
      periodStart,
      periodEnd,
      importedAt: now,
      adImpressions: sum.adImpressions,
      adClicks: sum.adClicks,
      adSold: sum.adSold,
      organicSold: sum.organicSold,
      adRevenue: sum.adRevenue,
      adFees: sum.adFees,
      organicImpressions: report.rows.reduce((n, r) => n + r.organicImpressions, 0),
      measuredAdRate: sum.measuredAdRate,
      roas: sum.adFees > 0 ? round2(sum.adRevenue / sum.adFees) : null,
    },
  });
  for (let i = 0; i < report.rows.length; i += CHUNK) {
    await prisma.adReportRow.createMany({
      data: report.rows.slice(i, i + CHUNK).map((r) => ({
        reportId: created.id,
        itemId: r.itemId,
        articleId: articleOf.get(r.itemId) ?? null,
        price: r.price,
        stock: r.stock,
        active: r.active,
        adImpressions: r.adImpressions,
        adClicks: r.adClicks,
        adSold: r.adSold,
        organicSold: r.organicSold,
        organicImpressions: r.organicImpressions,
        organicClicks: r.organicClicks,
        adRevenue: r.adRevenue,
        adFees: r.adFees,
      })),
    });
  }
  return created.id;
}

/** Entfernt einen Schnappschuss samt Zeilen (Rücknahme des Imports). */
export async function deleteAdSnapshot(prisma: PrismaClient, id: string): Promise<void> {
  await prisma.adReport.deleteMany({ where: { id } });
}
