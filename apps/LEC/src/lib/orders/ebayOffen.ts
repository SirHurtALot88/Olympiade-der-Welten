import type { PrismaClient } from "@prisma/client";
import { applyStockChange } from "./persist";

/** So lange gilt eine nur aus eBay bekannte Bestellung als „Billbee hat noch nicht gebucht“ (danach gewinnt der Billbee-Stand). */
export const EBAY_OFFEN_STUNDEN = 48;

/**
 * Bestellung direkt aus eBay: der Bestand wird sofort abgezogen (Chris 20.12.2026: Bestellung rechnet den Bestand nicht mit ein, man weiß nicht,
 * ob man nachbestellen soll). Billbee bucht dieselbe Menge später selbst ab und liefert dann denselben Stand: kein doppelter Abzug, weil der
 * Billbee-Stand den LEC-Stand ersetzt, nie davon abgezogen wird. Mengen je Artikel zusammengefasst, Bestand nie unter 0.
 */
export async function ziehBestandFuerNeueEbayBestellungen(prisma: PrismaClient, zeilen: { articleId: string | null; qty: number }[]): Promise<number> {
  const menge = new Map<string, number>();
  for (const z of zeilen) if (z.articleId && z.qty > 0) menge.set(z.articleId, (menge.get(z.articleId) ?? 0) + z.qty);
  let geaendert = 0;
  for (const [id, qty] of menge) {
    const a = await prisma.article.findUnique({ where: { id }, select: { stock: true } });
    if (!a) continue;
    const after = Math.max(0, a.stock - Math.round(qty));
    if (after === a.stock) continue;
    await applyStockChange(prisma, id, a.stock, after);
    abgezogen().set(id, Date.now() + ABZUG_HALTEN_MS);
    geaendert++;
  }
  return geaendert;
}

/**
 * Artikel mit einer eBay-Bestellung, die Billbee noch nicht geliefert hat (vorläufiger Einzelverkauf `ebay-api`, jünger als `EBAY_OFFEN_STUNDEN`;
 * er fällt weg, sobald Billbee die Bestellung liefert): Billbee hat sie womöglich noch nicht abgebucht, sein Bestand darf den in LEC schon
 * abgezogenen deshalb nicht wieder anheben.
 */
export async function artikelMitOffenerEbayBestellung(prisma: PrismaClient, now: Date = new Date()): Promise<Set<string>> {
  const since = new Date(now.getTime() - EBAY_OFFEN_STUNDEN * 3_600_000);
  const sales = await prisma.sale.findMany({ where: { source: "ebay-api", soldAt: { gte: since } }, select: { articleId: true } });
  const ids = new Set(sales.map((x) => x.articleId));
  for (const [id, bis] of abgezogen()) if (bis > now.getTime()) ids.add(id);
  return ids;
}

/** So lange hält ein in LEC schon abgezogener Bestand, den Billbee noch nicht gebucht hat (Billbee bucht eBay-Verkäufe manchmal erst nach Minuten). */
export const ABZUG_HALTEN_MS = 6 * 3_600_000;
declare global {
  // eslint-disable-next-line no-var
  var __lecBestandAbgezogen: Map<string, number> | undefined;
}
const abgezogen = () => (globalThis.__lecBestandAbgezogen ??= new Map<string, number>());

/**
 * Neue Bestellung kam über Billbee, Billbee zeigt den Bestand aber noch unverändert (noch nicht abgebucht): der Bestand wird sofort in LEC
 * abgezogen (Chris 02.01.2027). Der Billbee-Stand ersetzt ihn später, kein doppelter Abzug; bis dahin hebt der Abgleich ihn nicht wieder an.
 */
export async function ziehBestandWennBillbeeNochNichtGebucht(prisma: PrismaClient, articleId: string, stock: number, qty: number, now: Date = new Date()): Promise<boolean> {
  const after = Math.max(0, stock - Math.round(qty));
  if (qty <= 0 || after === stock) return false;
  await applyStockChange(prisma, articleId, stock, after);
  abgezogen().set(articleId, now.getTime() + ABZUG_HALTEN_MS);
  return true;
}
