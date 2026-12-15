import type { PrismaClient } from "@prisma/client";
import { direkterAbgleichAktiv } from "./angeboteAbgleich";

/**
 * Nachtlauf (Chris 15.12.2026): „alles was bei eBay beendet ist, kannst du im Nachtlauf auslisten, damit es sauber ist.“
 * Artikel mit Bestand, deren eBay-Angebot laut direktem eBay-Abgleich seit mindestens einem Tag beendet ist, werden zum Auslisten
 * vorgemerkt (wie der Knopf „Auslisten vormerken“): 30 Tage noch mit Kennzeichnung in der Übersicht, danach nur über Suche und Filter.
 * Nichts wird gelöscht; alle Auswertungen bleiben unverändert. Artikel ohne Bestand sind ohnehin ruhend und bleiben unberührt,
 * ausgeblendete auch. Ohne frischen direkten eBay-Abgleich passiert nichts (sonst könnte ein alter Stand falsch „beendet“ melden).
 */
export const BEENDET_SEIT_MIN_TAGE = 1;

export function beendeteAuslistenFilter(now: Date) {
  return {
    ebayActive: false,
    ebayEndedAt: { not: null, lte: new Date(now.getTime() - BEENDET_SEIT_MIN_TAGE * 86_400_000) },
    stock: { gt: 0 },
    delistMarkedAt: null,
    hidden: false,
  };
}

export async function beendeteAuslisten(prisma: PrismaClient, now: Date = new Date()): Promise<{ vorgemerkt: number; uebersprungen?: string }> {
  if (!(await direkterAbgleichAktiv(prisma, now))) return { vorgemerkt: 0, uebersprungen: "kein frischer eBay-Abgleich" };
  const res = await prisma.article.updateMany({ where: beendeteAuslistenFilter(now), data: { delistMarkedAt: now } });
  return { vorgemerkt: res.count };
}
