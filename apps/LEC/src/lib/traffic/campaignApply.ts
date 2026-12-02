import type { PrismaClient } from "@prisma/client";
import type { CampaignReport } from "./campaign";
import { markEndedDone } from "./endedApply";
import { setReportKind } from "./reportKind";

export interface CampaignApplyResult {
  total: number;
  matched: number;
  unmatched: number;
  /** Neu als beendet erkannt (laut Status "Beendet/Entfernt") und ausgeblendet. */
  ended: number;
  /** Waren als beendet markiert, stehen aber wieder als "Aktiv" im Bericht. */
  relisted: number;
  /** Aktive Angebote im Bericht. */
  activeRows: number;
}

/** Mindestzahl Zeilen, damit ein Bericht als vollständig genug für die Beendet-Erkennung gilt. */
export const CAMPAIGN_MIN_ROWS = 100;

/**
 * Schreibt den Kampagnenbericht an die Artikel (Zuordnung über die eBay-Artikelnummer): Aufrufe (Anzeigen- plus organische Klicks), Impressions,
 * Verkäufe, die Anzeigenzahlen, und erkennt beendete Angebote EXAKT über den Status. Packs und andere Spiele stehen nicht im Bericht und
 * werden deshalb nicht als beendet behandelt (anders als beim Traffic-Bericht, wo Fehlen als Beendet galt).
 */
export async function applyCampaignReport(prisma: PrismaClient, report: CampaignReport, now: Date = new Date()): Promise<CampaignApplyResult> {
  const at = report.periodEnd ?? now;
  const articles = await prisma.article.findMany({ where: { ebayItemId: { in: report.rows.map((r) => r.itemId) } }, select: { id: true, ebayItemId: true, ebayEndedAt: true, hidden: true, currentVk: true } });
  const byItem = new Map<string, typeof articles>();
  for (const a of articles) if (a.ebayItemId) byItem.set(a.ebayItemId, [...(byItem.get(a.ebayItemId) ?? []), a]);
  const enough = report.rows.length >= CAMPAIGN_MIN_ROWS;
  const ops = [];
  const endedIds: string[] = [];
  const relistedIds: string[] = [];
  let matched = 0;
  for (const r of report.rows) {
    const list = byItem.get(r.itemId);
    if (!list) continue;
    matched++;
    const ids = list.map((a) => a.id);
    // Nur aktive Angebote werden getrackt (Chris, 02.12.2026): von beendeten Angeboten zählt allein der Status, nicht ihre Zahlen.
    if (r.active) ops.push(
      prisma.article.updateMany({
        where: { id: { in: ids } },
        data: {
          trafficViews: r.adClicks + r.organicClicks,
          trafficImpressions: r.adImpressions + r.organicImpressions,
          trafficSold: r.adSold + r.organicSold,
          trafficAt: at,
          adImpressions: r.adImpressions,
          adClicks: r.adClicks,
          adSold: r.adSold,
          adRevenue: Math.round(r.adRevenue * 100) / 100,
          adFees: Math.round(r.adFees * 100) / 100,
        },
      })
    );
    // Aktionspreis: der Bericht nennt den aktuellen Angebotspreis. Liegt er unter dem Normalpreis (Billbee), ist es die Aktion; sonst keine.
    if (r.active) {
      for (const a of list) {
        const sale = r.price != null && r.price > 0 && a.currentVk != null && a.currentVk > 0 && r.price < a.currentVk * 0.99 ? Math.round(r.price * 100) / 100 : null;
        ops.push(prisma.article.update({ where: { id: a.id }, data: { ebaySalePrice: sale } }));
      }
    }
    if (!enough) continue;
    for (const a of list) {
      if (!r.active && a.ebayEndedAt === null) endedIds.push(a.id);
      if (r.active && a.ebayEndedAt !== null) relistedIds.push(a.id);
    }
  }
  await prisma.$transaction(ops);
  // eBay ist die Wahrheit für „aktiv“: Aktiv im Bericht = true, beendet = false; Artikel, deren Nummer nicht (mehr) im Bericht steht, sind unbekannt (null).
  const activeIds = new Set<string>();
  const inactiveIds = new Set<string>();
  const seenIds = new Set<string>();
  for (const r of report.rows) {
    for (const a of byItem.get(r.itemId) ?? []) {
      seenIds.add(a.id);
      (r.active ? activeIds : inactiveIds).add(a.id);
    }
  }
  if (enough) {
    await prisma.article.updateMany({ where: { ebayActive: { not: null }, id: { notIn: [...seenIds] } }, data: { ebayActive: null } });
    if (activeIds.size > 0) await prisma.article.updateMany({ where: { id: { in: [...activeIds] } }, data: { ebayActive: true } });
    if (inactiveIds.size > 0) await prisma.article.updateMany({ where: { id: { in: [...inactiveIds] } }, data: { ebayActive: false } });
  }
  if (endedIds.length > 0) {
    await prisma.article.updateMany({ where: { id: { in: endedIds } }, data: { ebayEndedAt: now } });
    await prisma.article.updateMany({ where: { id: { in: endedIds }, hidden: false }, data: { hidden: true } });
  }
  if (relistedIds.length > 0) await prisma.article.updateMany({ where: { id: { in: relistedIds } }, data: { ebayEndedAt: null } });
  await setReportKind(prisma, "kampagne");
  await markEndedDone(prisma, at, `Kampagnenbericht: ${endedIds.length} beendet, ${relistedIds.length} wieder gelistet`);
  return { total: report.rows.length, matched, unmatched: report.rows.length - matched, ended: endedIds.length, relisted: relistedIds.length, activeRows: report.rows.filter((r) => r.active).length };
}
