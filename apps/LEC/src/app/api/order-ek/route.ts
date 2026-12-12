import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Einkaufspreis einer Bestellposition von Hand (Chris, 30.11.): `ek` in EUR je Stueck (0 erlaubt) setzt ihn, `ek: null` nimmt ihn zurueck.
 * Schluessel ist Bestellnummer + Positionstitel, damit der Wert den naechsten Billbee-Abruf uebersteht.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { ref?: unknown; title?: unknown; ek?: unknown } | null;
  const ref = typeof body?.ref === "string" ? body.ref : "";
  const title = typeof body?.title === "string" ? body.title : "";
  const ek = body?.ek;
  if (!ref || !title) return NextResponse.json({ error: "ref und title fehlen" }, { status: 400 });
  if (ek !== null && !(typeof ek === "number" && Number.isFinite(ek) && ek >= 0 && ek <= 100_000)) {
    return NextResponse.json({ error: "ek muss eine Zahl von 0 bis 100000 (EUR je Stück) oder null sein" }, { status: 400 });
  }
  const exists = await prisma.shopOrder.findUnique({ where: { ref }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: "Bestellung nicht gefunden" }, { status: 404 });
  if (ek === null) await prisma.orderEk.deleteMany({ where: { orderRef: ref, title } });
  else await prisma.orderEk.upsert({ where: { orderRef_title: { orderRef: ref, title } }, create: { orderRef: ref, title, ek: Math.round(ek * 100) / 100 }, update: { ek: Math.round(ek * 100) / 100 } });
  for (const p of ["/bestellungen", `/bestellungen/${exists.id}`]) revalidatePath(p);
  return NextResponse.json({ ok: true });
}
