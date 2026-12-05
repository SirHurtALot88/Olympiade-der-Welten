import type { PrismaClient } from "@prisma/client";
import { cardmarketKaufLink } from "./link";
import { loadSortimentCached } from "../dashboard/sortimentCache";
import { rowPriceStep } from "../dashboard/rowPriceStep";
import { baueKorb, leerSeitTagen, NACHBESTELL_STANDARDMENGE, type Korb, type KorbArtikel } from "./basket";

/**
 * Der Einkaufskorb aus den fälligen Nachkäufen: dieselben Zeilen wie die Nachbestell-Liste im Sortiment
 * (`reorderDue` aus `assessReorder`, zurückgestellte und „gerade nachbestellte“ sind schon draußen).
 */
export async function loadKorb(prisma: PrismaClient, now: Date = new Date()): Promise<Korb> {
  const { rows, aggregates } = await loadSortimentCached(prisma);
  const agg = new Map(aggregates.map((a) => [a.articleId, a]));
  const faellig = rows.filter((r) => r.reorderDue && r.reorderReason && r.active && r.hidden !== true && !r.reorderedAt);
  // Bestandsbewegungen nur für ausverkaufte Artikel (Tage ohne Bestand).
  const leer = faellig.filter((r) => r.stock <= 0).map((r) => r.articleId);
  const moves = leer.length ? await prisma.stockMovement.findMany({ where: { articleId: { in: leer } }, select: { articleId: true, at: true, before: true, after: true } }) : [];
  const movesBy = new Map<string, { at: Date; before: number; after: number }[]>();
  for (const m of moves) movesBy.set(m.articleId, [...(movesBy.get(m.articleId) ?? []), m]);

  const artikel: KorbArtikel[] = faellig.map((r) => {
    const a = agg.get(r.articleId);
    const step = rowPriceStep(r);
    return {
      id: r.articleId,
      nameRaw: r.nameRaw,
      setCode: r.setCode,
      qty: r.reorderQty ?? NACHBESTELL_STANDARDMENGE,
      ek: r.currentEk !== null && r.currentEk > 0 ? r.currentEk : null,
      grund: r.reorderReason!,
      units365: a?.windows["365"]?.qty ?? r.velocity[2] ?? 0,
      stock: r.stock,
      leerSeitTagen: leerSeitTagen(r.stock, movesBy.get(r.articleId) ?? [], a?.lastSoldAt ?? r.lastSoldAt ?? null, now),
      cardmarketUrl: cardmarketKaufLink(r),
      ekSchaetzung: r.market?.value != null && r.market.value > 0 ? r.market.value : null,
      nachkaufPreis: step ? step.step.newPrice : null,
    };
  });
  return baueKorb(artikel);
}
