import type { PrismaClient } from "@prisma/client";
import { deleteAdSnapshot } from "../ads/snapshot";

const KEY = "trafficLastImport";

/** Protokoll des letzten Kampagnenbericht-Imports (Review 02.12., T9): reicht, um das Ausblenden und neue Zuordnungen zurückzunehmen. */
export interface CampaignImportLog {
  appliedAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  days: number | null;
  /** Alle durch diesen Import als beendet markierten Artikel (ebayEndedAt gesetzt). */
  endedIds: string[];
  /** Davon die, die erst durch diesen Import ausgeblendet wurden. */
  hiddenIds: string[];
  /** Über Set-Code neu zugeordnete Angebote mit dem alten Stand. */
  assigned: { id: string; itemId: string; prevItemId: string | null; prevEndedAt: string | null; unhide: boolean }[];
  measuredAdRate: number | null;
  ended: number;
  relisted: number;
  /** Schnappschuss des Berichts (AdReport), wird bei der Rücknahme mit entfernt. */
  adReportId?: string;
  undone: boolean;
}

export async function saveCampaignImportLog(prisma: PrismaClient, log: CampaignImportLog): Promise<void> {
  const value = JSON.stringify(log);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

export async function loadCampaignImportLog(prisma: PrismaClient): Promise<CampaignImportLog | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as CampaignImportLog;
  } catch {
    return null;
  }
}

/**
 * Nimmt den letzten Import zurück: blendet genau die durch ihn ausgeblendeten Artikel wieder ein, setzt ebayEndedAt (und den eBay-Status auf
 * „unbekannt“) zurück und stellt neu zugeordnete Artikelnummern wieder her. Die Traffic- und Anzeigenzahlen bleiben (sie überschreiben sich beim
 * nächsten Bericht). Null, wenn es nichts zurückzunehmen gibt.
 */
export async function undoLastCampaignImport(prisma: PrismaClient): Promise<{ unhidden: number; reset: number; restored: number } | null> {
  const log = await loadCampaignImportLog(prisma);
  if (!log || log.undone) return null;
  if (log.hiddenIds.length > 0) await prisma.article.updateMany({ where: { id: { in: log.hiddenIds } }, data: { hidden: false } });
  if (log.endedIds.length > 0) await prisma.article.updateMany({ where: { id: { in: log.endedIds } }, data: { ebayEndedAt: null, ebayActive: null } });
  for (const a of log.assigned) {
    await prisma.article.update({ where: { id: a.id }, data: { ebayItemId: a.prevItemId, ebayEndedAt: a.prevEndedAt ? new Date(a.prevEndedAt) : null, ...(a.unhide ? { hidden: true } : {}) } });
  }
  if (log.adReportId) await deleteAdSnapshot(prisma, log.adReportId);
  await saveCampaignImportLog(prisma, { ...log, undone: true });
  return { unhidden: log.hiddenIds.length, reset: log.endedIds.length, restored: log.assigned.length };
}
