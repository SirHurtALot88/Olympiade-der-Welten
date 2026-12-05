import type { PrismaClient } from "@prisma/client";
import type { SyncReport } from "./images/sync";
import type { MarketSyncReport } from "./market/sync";

/**
 * Der letzte Lauf von eBay-Shop und Cardmarket (Ende, Fehler, Kurzsatz) bleibt in der Datenbank erhalten (Chris, 02.12.):
 * die Karte "Aktualisieren" zeigte nach jedem Neustart des Servers "noch nie", und bei einem Fehler verschwand der Grund.
 */
export interface LastRun {
  finishedAt: string;
  error: string | null;
  detail: string | null;
}

const key = (k: string) => `syncLast:${k}`;

export async function rememberRun(prisma: PrismaClient, k: string, run: LastRun): Promise<void> {
  const value = JSON.stringify(run);
  await prisma.appSetting.upsert({ where: { key: key(k) }, create: { key: key(k), value }, update: { value } }).catch(() => undefined);
}

export async function recallRun(prisma: PrismaClient, k: string): Promise<LastRun | null> {
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: key(k) } });
    if (!row) return null;
    const v = JSON.parse(row.value) as Partial<LastRun>;
    return typeof v.finishedAt === "string" ? { finishedAt: v.finishedAt, error: typeof v.error === "string" ? v.error : null, detail: typeof v.detail === "string" ? v.detail : null } : null;
  } catch {
    return null;
  }
}

/** Kurzsatz zum eBay-Shop-Lauf: was gefunden, bepreist und als beendet erkannt wurde, und ob eBay gedrosselt hat. */
export function imageRunDetail(r: Pick<SyncReport, "listings" | "priced" | "ended" | "endedHidden" | "emptyPages">): string {
  const parts = [`${r.listings} Angebote im Shop`, `${r.priced} mit Preis`, `${r.ended} als beendet erkannt${r.endedHidden ? ` (${r.endedHidden} ausgeblendet)` : ""}`];
  if (r.emptyPages.length > 0) parts.push(`${r.emptyPages.length} Seiten leer (eBay drosselt: Beendet-Erkennung ausgesetzt)`);
  return parts.join(", ");
}

export function marketRunDetail(r: Pick<MarketSyncReport, "articles" | "priceGuideDate">): string {
  return `${r.articles} Artikel${r.priceGuideDate ? `, Preisliste vom ${r.priceGuideDate.slice(0, 10)}` : ""}`;
}

/** Zeigt zuerst den Stand dieses Prozesses, sonst den gemerkten Lauf (nach einem Neustart). */
export function mergeRun(
  memory: { lastFinishedAt: string | null; lastError: string | null; lastDetail?: string | null },
  persisted: LastRun | null
): { lastFinishedAt: string | null; lastError: string | null; lastDetail: string | null } {
  if (memory.lastFinishedAt || memory.lastError || !persisted) return { lastFinishedAt: memory.lastFinishedAt, lastError: memory.lastError, lastDetail: memory.lastDetail ?? null };
  return { lastFinishedAt: persisted.finishedAt, lastError: persisted.error, lastDetail: persisted.detail };
}
