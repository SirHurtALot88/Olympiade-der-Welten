import type { PrismaClient } from "@prisma/client";
import { topfFuerZugang, type Topf } from "./lots";
import { loadPrivatGekauft, loadStichtagStand, STICHTAG_AM } from "./lotsDb";

/**
 * Bestandszugänge ab 01.01.2027 als Lose (Regeln von Chris, 08.12.2026):
 * - neu eingelesene Artikel (in LEC angelegt nach dem Stichtag, noch ohne Los): Topf 19 („neue Artikel aus Displays“);
 * - Nachkauf eines bekannten Artikels (ein Einkauf aus dem Billbee-Abgleich): § 25a, außer Chris stellt das Los auf 19 %.
 * Nur echte Zugänge (Einkauf oder neuer Artikel) werden Lose; ein bloßes Auseinanderlaufen von Bestand und Losen erzeugt nie ein Los,
 * damit kein Phantom-§-25a-Los entsteht (lieber zu viel Steuer als zu wenig).
 */
export async function abgleichLose(prisma: PrismaClient): Promise<{ neu: number; nachkauf: number }> {
  if (!(await loadStichtagStand(prisma))) return { neu: 0, nachkauf: 0 };
  let neu = 0;
  let nachkauf = 0;

  // Vorgemerkt „von privat gekauft“: neue Artikel kommen dann in § 25a statt 19 (Chris 09.12.).
  const privat = await loadPrivatGekauft(prisma);
  // 1. Einkäufe seit dem Stichtag, die noch kein Los haben.
  const purchases = await prisma.purchase.findMany({ where: { date: { gte: STICHTAG_AM } }, orderBy: { date: "asc" }, select: { id: true, articleId: true, qty: true, unitEk: true, date: true, article: { select: { createdAt: true } } } });
  if (purchases.length > 0) {
    const used = new Set((await prisma.stockLot.findMany({ where: { purchaseId: { in: purchases.map((p) => p.id) } }, select: { purchaseId: true } })).map((l) => l.purchaseId));
    for (const p of purchases) {
      if (used.has(p.id) || p.qty <= 0) continue;
      const hasLots = (await prisma.stockLot.count({ where: { articleId: p.articleId } })) > 0;
      const z = topfFuerZugang({ neuerArtikel: !hasLots && p.article.createdAt >= STICHTAG_AM, privat: privat.has(p.articleId) });
      await prisma.stockLot.create({ data: { articleId: p.articleId, topf: z.topf, menge: p.qty, rest: p.qty, ekBrutto: p.unitEk > 0 ? p.unitEk : null, herkunft: z.herkunft, purchaseId: p.id, am: p.date } });
      if (z.herkunft === "neu") neu++;
      else nachkauf++;
    }
  }

  // 2. Neu eingelesene Artikel mit Bestand, aber ohne Los (ihr erster Bestand ist kein Einkauf im Abgleich).
  const fresh = await prisma.article.findMany({ where: { createdAt: { gte: STICHTAG_AM }, stock: { gt: 0 }, stockLots: { none: {} } }, select: { id: true, stock: true, currentEk: true, createdAt: true } });
  for (const a of fresh) {
    const z = topfFuerZugang({ neuerArtikel: true, privat: privat.has(a.id) });
    await prisma.stockLot.create({ data: { articleId: a.id, topf: z.topf, menge: a.stock, rest: a.stock, ekBrutto: a.currentEk, herkunft: z.herkunft, am: a.createdAt } });
    if (z.herkunft === "neu") neu++;
    else nachkauf++;
  }
  return { neu, nachkauf };
}

export interface ZugangZeile {
  id: string;
  articleId: string;
  name: string;
  topf: Topf;
  herkunft: string;
  menge: number;
  rest: number;
  am: string;
}

/** Zugänge seit dem Stichtag (für die Steuerseite, mit Umschalter 19 % / § 25a). */
export async function loadZugaenge(prisma: PrismaClient, take = 200): Promise<ZugangZeile[]> {
  const rows = await prisma.stockLot.findMany({ where: { herkunft: { not: "stichtag" } }, orderBy: { am: "desc" }, take, select: { id: true, articleId: true, topf: true, herkunft: true, menge: true, rest: true, am: true, article: { select: { nameRaw: true } } } });
  return rows.map((r) => ({ id: r.id, articleId: r.articleId, name: r.article.nameRaw, topf: r.topf === "25a" ? "25a" : "19", herkunft: r.herkunft, menge: r.menge, rest: r.rest, am: r.am.toISOString() }));
}

/** Topf eines Zugangs-Loses von Hand umstellen („ausdrücklich 19 %“ oder zurück auf § 25a). Stichtag-Lose bleiben fest. */
export async function setzeTopf(prisma: PrismaClient, lotId: string, topf: Topf): Promise<boolean> {
  const lot = await prisma.stockLot.findUnique({ where: { id: lotId }, select: { herkunft: true } });
  if (!lot || lot.herkunft === "stichtag") return false;
  const herkunft = lot.herkunft === "neu" ? "neu" : topf === "19" ? "nachkauf_19" : "nachkauf";
  await prisma.stockLot.update({ where: { id: lotId }, data: { topf, herkunft } });
  return true;
}
