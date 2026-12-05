import type { PrismaClient } from "@prisma/client";
import { detectEnded, type EndedResult } from "./ended";
import { getReportKind } from "./reportKind";

/** Schreibt das Ergebnis der Erkennung: beendete Artikel markieren und ausblenden, wieder gelistete entmarkieren. */
export async function applyEnded(prisma: PrismaClient, detected: EndedResult, now: Date = new Date()): Promise<void> {
  if (detected.ended.length > 0) {
    await prisma.article.updateMany({ where: { id: { in: detected.ended } }, data: { ebayEndedAt: now } });
    await prisma.article.updateMany({ where: { id: { in: detected.ended }, hidden: false }, data: { hidden: true } });
  }
  if (detected.relisted.length > 0) await prisma.article.updateMany({ where: { id: { in: detected.relisted } }, data: { ebayEndedAt: null } });
}

/** Merker je Bericht (Berichtsende): dieselbe Auswertung läuft nur einmal, damit ein von Hand eingeblendeter Artikel eingeblendet bleibt. */
export const endedMarkerKey = (periodEnd: Date) => `trafficEnded:${periodEnd.toISOString().slice(0, 10)}`;

export async function markEndedDone(prisma: PrismaClient, periodEnd: Date, detail: string): Promise<void> {
  const key = endedMarkerKey(periodEnd);
  await prisma.appSetting.upsert({ where: { key }, create: { key, value: detail }, update: { value: detail } });
}

/**
 * Wertet den zuletzt gespeicherten Traffic-Bericht aus (Chris, 02.12.2026: ohne erneutes Einlesen): ein Artikel steht im Bericht, wenn sein
 * `trafficAt` dem jüngsten Berichtsende entspricht. Läuft einmal je Bericht (Merker), beim Serverstart.
 */
export async function applyEndedFromStoredReport(prisma: PrismaClient, now: Date = new Date()): Promise<{ ended: number; relisted: number; skipped: string | null } | null> {
  const latest = (await prisma.article.aggregate({ _max: { trafficAt: true } }))._max.trafficAt;
  if (!latest) return null;
  // Nach einem Kampagnenbericht gilt der Status je Angebot, nicht das Fehlen im Bericht (Packs und andere Spiele stehen dort nicht).
  if ((await getReportKind(prisma)) === "kampagne") return null;
  if (await prisma.appSetting.findUnique({ where: { key: endedMarkerKey(latest) } })) return null;
  const articles = await prisma.article.findMany({ where: { ebayItemId: { not: null } }, select: { id: true, ebayItemId: true, createdAt: true, ebayEndedAt: true, trafficAt: true } });
  const inReport = new Set(articles.filter((a) => a.trafficAt && a.trafficAt.getTime() === latest.getTime()).map((a) => a.ebayItemId as string));
  const detected = detectEnded(inReport, articles, latest);
  await applyEnded(prisma, detected, now);
  await markEndedDone(prisma, latest, `${detected.ended.length} beendet, ${detected.relisted.length} wieder gelistet${detected.skipped ? `; ${detected.skipped}` : ""}`);
  return { ended: detected.ended.length, relisted: detected.relisted.length, skipped: detected.skipped };
}
