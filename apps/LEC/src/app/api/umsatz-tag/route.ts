import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadOrdersContext, viewOrder, ORDER_INCLUDE } from "@/lib/orders/view";
import { dayKey, startOfBerlinDay } from "@/lib/orders/days";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Reine Lese-Route: Umsatz und eBay-Gebühren je Berliner Verkaufstag (Bestelldatum).
 * GET /api/umsatz-tag?von=2026-12-01&bis=2026-12-20 (beide Tage inklusive).
 * `privat…` = Privatverkäufe (nicht Sammelkarten), stehen nicht in den Summen. `verkaufskosten` = eBay-Gebühr + Anzeigengebühr (wie in der Tabelle „Verkaufskosten inkl. Shopgebühr“).
 */
export async function GET(req: NextRequest) {
  const von = req.nextUrl.searchParams.get("von") ?? "";
  const bis = req.nextUrl.searchParams.get("bis") ?? von;
  if (!DATUM.test(von) || !DATUM.test(bis) || bis < von) {
    return NextResponse.json({ error: "von und bis im Format JJJJ-MM-TT, bis nicht vor von" }, { status: 400 });
  }
  const start = startOfBerlinDay(von);
  const ende = new Date(startOfBerlinDay(bis).getTime() + 86_400_000);
  const ctx = await loadOrdersContext(prisma);
  const rows = await prisma.shopOrder.findMany({ where: { placedAt: { gte: start, lt: ende } }, include: ORDER_INCLUDE });
  const tage = new Map<string, { tag: string; bestellungen: number; umsatz: number; ebayGebuehr: number; anzeigenGebuehr: number; verkaufskosten: number; versand: number; privatBestellungen: number; privatUmsatz: number; privatEbayGebuehr: number; refs: { ref: string; zeit: string; umsatz: number; gebuehr: number; privat: boolean; versand: number; ust: number; topf: string | null; ek: number; db2: number | null }[] }>();
  for (const r of rows) {
    const o = viewOrder(r, ctx);
    const tag = dayKey(o.placedAt);
    const t = tage.get(tag) ?? { tag, bestellungen: 0, umsatz: 0, ebayGebuehr: 0, anzeigenGebuehr: 0, verkaufskosten: 0, versand: 0, privatBestellungen: 0, privatUmsatz: 0, privatEbayGebuehr: 0, refs: [] };
    tage.set(tag, t);
    t.refs.push({ ref: o.ref, zeit: o.placedAt, umsatz: o.rating.revenue + (o.rating.shippingIncome ?? 0), gebuehr: o.rating.fee + o.rating.adFee, privat: o.privat === true, versand: o.rating.shippingIncome ?? 0, ust: o.rating.ust, topf: o.rating.topf, ek: o.rating.ek, db2: o.rating.profit });
    // Privatverkäufe (Chris, 23.12.2026) zählen nicht in den Gewerbeumsatz; sie stehen als eigener Topf daneben (Grund für Abweichungen zu eBay).
    if (o.privat) {
      t.privatBestellungen += 1;
      t.privatUmsatz += o.rating.revenue + (o.rating.shippingIncome ?? 0);
      t.privatEbayGebuehr += o.rating.fee + o.rating.adFee;
      continue;
    }
    t.bestellungen += 1;
    t.umsatz += o.rating.revenue + (o.rating.shippingIncome ?? 0);
    t.versand += o.rating.shippingIncome ?? 0;
    t.ebayGebuehr += o.rating.fee;
    t.anzeigenGebuehr += o.rating.adFee;
    t.verkaufskosten += o.rating.fee + o.rating.adFee;
  }
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const liste = [...tage.values()]
    .sort((a, b) => a.tag.localeCompare(b.tag))
    .map((t) => ({ ...t, umsatz: r2(t.umsatz), ebayGebuehr: r2(t.ebayGebuehr), anzeigenGebuehr: r2(t.anzeigenGebuehr), verkaufskosten: r2(t.verkaufskosten), privatUmsatz: r2(t.privatUmsatz), privatEbayGebuehr: r2(t.privatEbayGebuehr) }));
  return NextResponse.json({ von, bis, tage: liste, stand: new Date().toISOString() });
}
