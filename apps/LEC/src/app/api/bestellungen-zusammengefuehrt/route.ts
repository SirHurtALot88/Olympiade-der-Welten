import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeZusammengefuehrt } from "@/lib/orders/zusammengefuehrt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Reine Lese-Route: Bestellungen, die Billbee nicht mehr liefert (dort zusammengefasst) und die LEC deshalb aus den Bestellseiten genommen hat.
 * Mit `?ref=<Bestellnummer>` stattdessen die gespeicherte Bestellung (Positionen, Land, Versand, Status; keine Käuferdaten) zur Fehlersuche.
 */
export async function GET(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get("ref")?.trim();
  if (ref) {
    const o = await prisma.shopOrder.findUnique({ where: { ref }, include: { items: { select: { title: true, qty: true, unitPrice: true, articleId: true } } } });
    if (!o) return NextResponse.json({ ref, gefunden: false });
    return NextResponse.json({ ref, gefunden: true, placedAt: o.placedAt, shippedAt: o.shippedAt, state: o.state, country: o.country, shippingPaid: o.shippingPaid, billbeeId: o.billbeeId, items: o.items });
  }
  const liste = await ladeZusammengefuehrt(prisma);
  return NextResponse.json({ anzahl: liste.length, bestellungen: [...liste].reverse() });
}
