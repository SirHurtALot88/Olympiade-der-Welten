import type { PrismaClient } from "@prisma/client";
import { loadActiveCostSettings } from "../dashboard/queries";
import { buyShippingShare, computeShopVolume } from "../pricing/costEngine";

/**
 * Einkaeufe aus dem Billbee-Abgleich erkennen (Chris, 21.11.): Chris traegt beim Einkaufen den neuen Einkaufspreis in Billbee ein.
 * Steigt der Bestand zwischen zwei Abgleichen, gilt der Zuwachs als Einkauf zum EK nach dem Abgleich -- aendert sich der EK nicht,
 * wurde zum selben Preis eingekauft. Daraus entstehen ein gewogener Durchschnittspreis und eine Entwicklung des echten Einkaufspreises.
 */
export const PURCHASE_SOURCE = "Billbee-Abgleich";

export interface StockIncrease {
  articleId: string;
  before: number;
  after: number;
  /** EK je Stueck nach dem Abgleich (Billbee CostPrice). */
  ek: number;
  /**
   * Seit wann sind verkaufte Stueck noch NICHT im `before`-Bestand: der juengere von letztem API-Abgleich und letzter Bestandsbewegung des Artikels
   * (der kompakte Bestellabruf zieht den Bestand alle 10 Minuten nach, dann steckt jeder Verkauf davor schon in `before` und darf nicht doppelt zaehlen).
   * Fehlt das Feld, gilt `sinceAt` des Aufrufs.
   */
  since?: Date | null;
}

/** Der spaetere von zwei Zeitpunkten (null zaehlt nicht). */
export function laterOf(a: Date | null | undefined, b: Date | null | undefined): Date | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return a.getTime() >= b.getTime() ? a : b;
}

/**
 * Einkaufs-Versand je erkanntem Stueck (R5): dieselbe Funktion wie im Sortiment und in den Bestellungen (`buyShippingShare`): mit
 * Kalkulation nach Volumen 904 Einkaufsbestellungen x 1,15 € / verkaufte Stueck (0,365 €), sonst 1,15 € x 50 %. Eine erkannte Bestandserhoehung ist
 * keine Cardmarket-Bestellung (der kompakte Abruf zerlegt eine Lieferung in mehrere Laeufe), darum je Stueck statt je Beleg; die Jahressumme
 * bleibt dieselbe wie in der Kostenrechnung (Chris: Porto rund 13 % der Einkaufssumme).
 */
export async function loadBuyShippingPerUnit(prisma: PrismaClient): Promise<number> {
  const [settings, windows] = await Promise.all([loadActiveCostSettings(prisma), prisma.saleWindow.findMany({ where: { window: "365" }, select: { qty: true, avgPrice: true } })]);
  const volume = computeShopVolume(windows, settings);
  return buyShippingShare({ shop: volume.units365d > 0 ? volume : null }, settings);
}

/**
 * Eingekaufte Stueck = Bestandszuwachs plus die zwischen den Abgleichen verkauften Stueck (der Bestand ging dazwischen schon runter).
 * null, wenn nichts eingekauft wurde.
 */
export function purchasedQty(before: number, after: number, soldSince: number): number | null {
  const delta = after - before;
  if (!(delta > 0)) return null;
  const qty = Math.round(delta + Math.max(0, soldSince));
  return qty > 0 ? qty : null;
}

/** Schreibt je erkanntem Zuwachs einen Einkauf. sinceAt = Zeitpunkt des vorigen Abgleichs (null = unbekannt, dann zaehlt nur der Zuwachs). */
export async function recordPurchases(prisma: PrismaClient, increases: StockIncrease[], sinceAt: Date | null, now: Date): Promise<number> {
  let written = 0;
  let perUnit: number | null = null;
  for (const inc of increases) {
    if (!(inc.ek > 0)) continue;
    let sold = 0;
    const since = inc.since !== undefined ? inc.since : sinceAt;
    if (since) {
      const agg = await prisma.sale.aggregate({ where: { articleId: inc.articleId, soldAt: { gt: since } }, _sum: { qty: true } });
      sold = agg._sum.qty ?? 0;
    }
    const qty = purchasedQty(inc.before, inc.after, sold);
    if (qty === null) continue;
    perUnit ??= await loadBuyShippingPerUnit(prisma);
    await prisma.purchase.create({ data: { articleId: inc.articleId, date: now, qty, unitEk: inc.ek, buyShipping: Math.round(qty * perUnit * 100) / 100, source: PURCHASE_SOURCE } });
    written++;
  }
  return written;
}
