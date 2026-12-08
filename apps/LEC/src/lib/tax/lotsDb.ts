import type { PrismaClient } from "@prisma/client";
import { planStichtag, type StichtagPlan } from "./lots";
import { REGELBESTEUERUNG_AB } from "./regime";

/**
 * Datenbank-Seite der Töpfe (Konzept docs/enterich-cards/DIFFERENZBESTEUERUNG_KONZEPT_08_12.md): Stichtag-Einteilung des Bestands.
 * Die Regeln selbst stehen in ./lots.ts.
 */

const STICHTAG_KEY = "steuer.stichtag";
/** Zeitpunkt der Lose aus dem Stichtag: 31.12.2026, 24 Uhr Berliner Zeit. */
export const STICHTAG_AM = new Date("2026-12-31T23:00:00.000Z");

export interface StichtagStand {
  at: string;
  summe: StichtagPlan["summe"];
}

/** Verkaufte Stück je Artikel über die ganze bekannte Historie. */
async function soldEverByArticle(prisma: PrismaClient): Promise<Map<string, number>> {
  const rows = await prisma.sale.groupBy({ by: ["articleId"], _sum: { qty: true } });
  return new Map(rows.map((r) => [r.articleId, r._sum.qty ?? 0]));
}

/** Einteilung des heutigen Bestands nach der Stichtag-Regel (0 Verkäufe = 19 %, sonst § 25a); nur lesen. */
export async function loadStichtagPlan(prisma: PrismaClient): Promise<StichtagPlan> {
  const [articles, sold] = await Promise.all([
    prisma.article.findMany({ where: { stock: { gt: 0 } }, select: { id: true, nameRaw: true, stock: true, currentEk: true }, orderBy: { nameRaw: "asc" } }),
    soldEverByArticle(prisma),
  ]);
  return planStichtag(articles.map((a) => ({ id: a.id, name: a.nameRaw, stock: a.stock, soldEver: sold.get(a.id) ?? 0, ek: a.currentEk })));
}

export async function loadStichtagStand(prisma: PrismaClient): Promise<StichtagStand | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: STICHTAG_KEY } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as StichtagStand;
  } catch {
    return null;
  }
}

/**
 * Stichtag festschreiben: je Artikel mit Bestand ein Los (Topf nach der Stichtag-Regel, EK = aktueller EK). Läuft genau einmal
 * (ein zweiter Aufruf gibt den gespeicherten Stand zurück) und frühestens am 01.01.2027 (Berliner Tag), außer `force` (Tests).
 */
export async function applyStichtag(prisma: PrismaClient, now: Date = new Date(), opts: { force?: boolean } = {}): Promise<StichtagStand | null> {
  const done = await loadStichtagStand(prisma);
  if (done) return done;
  const berlinDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(now);
  if (!opts.force && berlinDay < REGELBESTEUERUNG_AB) return null;
  const plan = await loadStichtagPlan(prisma);
  const data = plan.rows.map((r) => ({ articleId: r.id, topf: r.topf, menge: r.stock, rest: r.stock, ekBrutto: r.ek, herkunft: "stichtag", am: STICHTAG_AM }));
  const stand: StichtagStand = { at: now.toISOString(), summe: plan.summe };
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < data.length; i += 500) await tx.stockLot.createMany({ data: data.slice(i, i + 500) });
    await tx.appSetting.create({ data: { key: STICHTAG_KEY, value: JSON.stringify(stand) } });
  });
  return stand;
}
