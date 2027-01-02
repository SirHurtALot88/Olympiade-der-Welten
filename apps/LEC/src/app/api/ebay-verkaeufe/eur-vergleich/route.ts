import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { dayKey, startOfBerlinDay } from "@/lib/orders/days";
import { loadOrdersContext, viewOrder, ORDER_INCLUDE } from "@/lib/orders/view";
import { loadForecast } from "@/lib/forecast/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Erste Monate mit Privatverkäufen in LEC (Chris, 23.12.2026, Topf „Sonstige Artikel“); davor gibt es sie hier nicht. */
const PRIVAT_AB = "2026-10-01";

/**
 * Nur lesend: EÜR-Monate (Umsatz, Wareneinkauf, Gebühren, Betriebskosten) und die Privatverkäufe je Monat aus den Bestellungen, für die Gegenüberstellung
 * mit der Tabelle eBay Verkäufe. Ändert nichts an EÜR- oder Steuerdaten.
 */
export async function GET() {
  const fc = await loadForecast(prisma, { ausVerkaeufe: false });
  const euer = fc.euer.map((e) => ({ monat: `${e.jahr}-${String(e.monat + 1).padStart(2, "0")}`, umsatz: e.umsatz, wareneinkauf: e.wareneinkauf, gebuehren: e.gebuehren, betriebskosten: e.betriebskosten, status: e.status }));
  const ctx = await loadOrdersContext(prisma);
  const rows = await prisma.shopOrder.findMany({ where: { placedAt: { gte: startOfBerlinDay(PRIVAT_AB) } }, include: ORDER_INCLUDE });
  const privat: Record<string, number> = {};
  for (const r of rows) {
    const o = viewOrder(r, ctx);
    if (!o.privat) continue;
    const m = dayKey(o.placedAt).slice(0, 7);
    privat[m] = (privat[m] ?? 0) + o.rating.revenue + (o.rating.shippingIncome ?? 0);
  }
  for (const m of Object.keys(privat)) privat[m] = Math.round(privat[m] * 100) / 100;
  return NextResponse.json({ euer, privat, privatAb: PRIVAT_AB.slice(0, 7) });
}
