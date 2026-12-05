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
 * Bei gleichem Namen nach der Normalisierung (z. B. "3x Foo" und "Foo") gibt es in LEC einen Artikel. Bisher zählte die ERSTE Zeile der
 * Billbee-Liste, egal welche; stand das Einzelstück vor dem 3er-Pack, zeigte LEC dessen Preis (Chris, 02.12.2026: Harpyien Kanalisiererin,
 * Billbee-Preis 3,19 € statt 14,99 € beim eBay-Angebot). Jetzt gewinnt die Zeile, die zum gelisteten Angebot gehört: mit eBay-Artikelnummer,
 * dann mit Bestand, dann mit Preis; bei Gleichstand die erste.
 */
export function pickBestMasters(masters: readonly MasterProduct[]): MasterProduct[] {
  const score = (m: MasterProduct) => (m.ebayItemId ? 4 : 0) + (m.row.stock > 0 ? 2 : 0) + (m.row.currentVk !== null && m.row.currentVk > 0 ? 1 : 0);
  const best = new Map<string, MasterProduct>();
  for (const m of masters) {
    const cur = best.get(m.row.nameNormalized);
    if (!cur || score(m) > score(cur)) best.set(m.row.nameNormalized, m);
  }
  // Reihenfolge der ersten Fundstelle bleibt erhalten
  return [...new Set(masters.map((m) => m.row.nameNormalized))].map((n) => best.get(n) as MasterProduct);
}

/**
 * Schreibt den Billbee-Artikelstamm (Bestand, VK, EK, Mindest-/Soll-Bestand, Billbee-Id, eBay-Artikelnummer) in die Datenbank.
 * Gemeinsam fuer den vollen Abruf und den Abruf "nur Artikelstamm".
 */
export async function persistMasters(prisma: PrismaClient, allMasters: MasterProduct[]): Promise<MastersPersistResult> {
  const masters = pickBestMasters(allMasters);
  const artikelPersist = await persistBillbeeArtikel(
    prisma,
    masters.map((m) => m.row)
  );
  // eBay-Artikelnummern aus Billbee. Eine vom Shop-Abruf bestaetigte Nummer (ebayPrice gesetzt) bleibt: der Shop zeigt, was gerade gelistet ist.
  let ebayIds = 0;
  let minStockCount = 0;
  const duplicateMasters = allMasters.length - masters.length;
  for (const m of masters) {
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
