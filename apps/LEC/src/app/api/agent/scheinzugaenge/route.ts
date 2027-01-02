import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { PURCHASE_SOURCE } from "@/lib/billbee/purchases";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Fenster, in dem ein Anstieg direkt nach einem Abzug als Rückgängigmachen gilt. */
const FENSTER_MS = 30 * 60_000;

/**
 * Nur lesend, für Agenten mit Token (GET unter /api): mutmaßliche Scheinzugänge seit Beginn der Einkaufserfassung (21.11.2026).
 * Muster: Der Bestand fiel (Verkauf, in LEC abgezogen) und stieg gleich darauf um genau dieselbe Menge auf den alten Stand zurück, weil Billbee
 * den Verkauf noch nicht gebucht hatte; der Anstieg wurde als Einkauf `Billbee-Abgleich` verbucht. Ändert nichts.
 */
export async function GET() {
  const purchases = await prisma.purchase.findMany({
    where: { source: PURCHASE_SOURCE, date: { gte: new Date("2026-11-21T00:00:00Z") } },
    orderBy: { date: "asc" },
    select: { id: true, articleId: true, date: true, qty: true, unitEk: true, article: { select: { nameRaw: true, stock: true } } },
  });
  const verdacht: unknown[] = [];
  const byArticle = new Map<string, typeof purchases>();
  for (const p of purchases) byArticle.set(p.articleId, [...(byArticle.get(p.articleId) ?? []), p]);
  for (const [articleId, list] of byArticle) {
    const moves = await prisma.stockMovement.findMany({ where: { articleId, at: { gte: new Date("2026-11-21T00:00:00Z") } }, orderBy: [{ at: "asc" }, { id: "asc" }], select: { at: true, before: true, after: true, ek: true } });
    for (const p of list) {
      const up = moves.findIndex((m) => m.after > m.before && Math.abs(m.at.getTime() - p.date.getTime()) <= 120_000);
      if (up < 1) continue;
      const prev = moves[up - 1];
      const m = moves[up];
      const zurueck = prev.after < prev.before && prev.after === m.before && prev.before === m.after && m.at.getTime() - prev.at.getTime() <= FENSTER_MS;
      if (!zurueck) continue;
      const lots = await prisma.stockLot.findMany({ where: { purchaseId: p.id }, select: { id: true, topf: true, menge: true, rest: true, topfBestaetigt: true } });
      verdacht.push({
        purchaseId: p.id,
        artikel: p.article.nameRaw,
        stockJetzt: p.article.stock,
        zugangAm: p.date.toISOString(),
        qty: p.qty,
        unitEk: p.unitEk,
        abzugAm: prev.at.toISOString(),
        abzug: `${prev.before}→${prev.after}`,
        anstieg: `${m.before}→${m.after}`,
        lose: lots,
      });
    }
  }
  return NextResponse.json({ geprueft: purchases.length, verdacht: verdacht.length, liste: verdacht });
}
