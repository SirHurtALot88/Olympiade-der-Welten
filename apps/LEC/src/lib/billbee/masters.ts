import type { PrismaClient } from "@prisma/client";
import { persistBillbeeArtikel, type PersistBillbeeArtikelResult } from "../pipeline/persist";
import type { MasterProduct } from "./map";

export interface MastersPersistResult {
  artikelPersist: PersistBillbeeArtikelResult;
  ebayIds: number;
  minStockCount: number;
  duplicateMasters: number;
}

/**
 * Schreibt den Billbee-Artikelstamm (Bestand, VK, EK, Mindest-/Soll-Bestand, Billbee-Id, eBay-Artikelnummer) in die Datenbank.
 * Gemeinsam fuer den vollen Abruf und den Abruf "nur Artikelstamm".
 */
export async function persistMasters(prisma: PrismaClient, masters: MasterProduct[]): Promise<MastersPersistResult> {
  const artikelPersist = await persistBillbeeArtikel(
    prisma,
    masters.map((m) => m.row)
  );
  // eBay-Artikelnummern aus Billbee. Eine vom Shop-Abruf bestaetigte Nummer (ebayPrice gesetzt) bleibt: der Shop zeigt, was gerade gelistet ist.
  let ebayIds = 0;
  let minStockCount = 0;
  const seenMasters = new Set<string>();
  let duplicateMasters = 0;
  for (const m of masters) {
    if (seenMasters.has(m.row.nameNormalized)) {
      duplicateMasters++;
      continue;
    }
    seenMasters.add(m.row.nameNormalized);
    // Mindest-/Soll-Bestand aus Billbee (auch zuruecksetzen, wenn dort nicht mehr gepflegt)
    await prisma.article.updateMany({ where: { nameNormalized: m.row.nameNormalized }, data: { minStock: m.minStock, desiredStock: m.desiredStock, ...(m.id ? { billbeeId: m.id } : {}) } });
    if (m.minStock !== null) minStockCount++;
    if (!m.ebayItemId) continue;
    const res = await prisma.article.updateMany({ where: { nameNormalized: m.row.nameNormalized, ebayPrice: null }, data: { ebayItemId: m.ebayItemId } });
    ebayIds += res.count;
  }
  return { artikelPersist, ebayIds, minStockCount, duplicateMasters };
}

/** Alles, was der Stamm nicht (mehr) aktiv fuehrt, ist ausgelaufen. Ohne Stammartikel wird nichts deaktiviert. */
export async function deactivateMissing(prisma: PrismaClient, masters: MasterProduct[]): Promise<number> {
  if (masters.length === 0) return 0;
  const res = await prisma.article.updateMany({
    where: { active: true, nameNormalized: { notIn: masters.map((m) => m.row.nameNormalized) } },
    data: { active: false },
  });
  return res.count;
}
