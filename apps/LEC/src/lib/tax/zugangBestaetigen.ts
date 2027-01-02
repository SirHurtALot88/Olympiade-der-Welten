import type { PrismaClient } from "@prisma/client";
import { BESTAETIGT, UNBESTAETIGT } from "../billbee/einkaufStatus";
import { neutralisiereFehlbuchung } from "../billbee/purchases";
import { abgleichLose } from "./lotsSync";

export interface UnbestaetigterZugang {
  id: string;
  articleId: string;
  name: string;
  am: string;
  qty: number;
  unitEk: number;
  /** Bestand des Artikels jetzt (Billbee). */
  bestand: number;
}

/** Bestandsanstiege ohne erkennbare Lieferung: zählen erst nach Chris' Bestätigung als Einkauf (02.01.2027). */
export async function loadUnbestaetigteZugaenge(prisma: PrismaClient): Promise<UnbestaetigterZugang[]> {
  const rows = await prisma.purchase.findMany({ where: { status: UNBESTAETIGT, qty: { gt: 0 } }, orderBy: { date: "desc" }, select: { id: true, articleId: true, date: true, qty: true, unitEk: true, article: { select: { nameRaw: true, stock: true } } } });
  return rows.map((r) => ({ id: r.id, articleId: r.articleId, name: r.article.nameRaw, am: r.date.toISOString(), qty: r.qty, unitEk: r.unitEk, bestand: r.article.stock }));
}

/**
 * Zugang bestätigen: er zählt ab jetzt in Einkaufssummen, FIFO-EK und Steuer-Losen. Das Los darf den echten Bestand nicht übersteigen
 * (Stücke, die schon ohne Los verkauft wurden, sind nicht mehr da): Rest = Bestand minus die übrigen Lose, höchstens die Menge.
 */
export async function bestaetigeZugang(prisma: PrismaClient, purchaseId: string, now: Date = new Date()): Promise<boolean> {
  const p = await prisma.purchase.findUnique({ where: { id: purchaseId }, select: { status: true, qty: true, articleId: true } });
  if (!p || p.status !== UNBESTAETIGT || p.qty <= 0) return false;
  await prisma.purchase.update({ where: { id: purchaseId }, data: { status: BESTAETIGT, bestaetigtAm: now } });
  await abgleichLose(prisma);
  const lot = await prisma.stockLot.findFirst({ where: { purchaseId } });
  if (lot) {
    const [art, andere] = await Promise.all([
      prisma.article.findUnique({ where: { id: p.articleId }, select: { stock: true } }),
      prisma.stockLot.aggregate({ where: { articleId: p.articleId, id: { not: lot.id } }, _sum: { rest: true } }),
    ]);
    const rest = Math.max(0, Math.min(lot.menge, (art?.stock ?? 0) - (andere._sum.rest ?? 0)));
    if (rest !== lot.rest) await prisma.stockLot.update({ where: { id: lot.id }, data: { rest } });
  }
  return true;
}

/** Zugang ablehnen: Fehlbuchung (Menge 0), nichts wird gelöscht; der Bestand selbst folgt weiter Billbee. */
export async function lehneZugangAb(prisma: PrismaClient, purchaseId: string): Promise<boolean> {
  const p = await prisma.purchase.findUnique({ where: { id: purchaseId }, select: { status: true } });
  if (!p || p.status !== UNBESTAETIGT) return false;
  return neutralisiereFehlbuchung(prisma, purchaseId);
}
