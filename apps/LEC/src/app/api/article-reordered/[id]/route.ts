import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * "Gerade nachbestellt": merkt Datum und (optional) Menge am Artikel; solange gesetzt, kommt kein Nachbestell-Hinweis.
 * `qty: null` mit `reordered: true` = ohne Menge. `reordered: false` nimmt die Markierung zurueck. Beim Billbee-Abruf
 * setzt sich die Markierung von selbst zurueck, sobald der Bestand steigt.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { reordered?: unknown; qty?: unknown; ek?: unknown } | null;
  if (typeof body?.reordered !== "boolean") return NextResponse.json({ error: "reordered (true/false) fehlt" }, { status: 400 });
  const qty = body.qty;
  if (qty !== undefined && qty !== null && !(typeof qty === "number" && Number.isInteger(qty) && qty >= 1 && qty <= 10000)) {
    return NextResponse.json({ error: "qty muss eine ganze Zahl von 1 bis 10000 sein" }, { status: 400 });
  }
  const ek = body.ek;
  if (ek !== undefined && ek !== null && !(typeof ek === "number" && Number.isFinite(ek) && ek > 0 && ek <= 10000)) {
    return NextResponse.json({ error: "ek muss eine Zahl größer 0 sein" }, { status: 400 });
  }
  const data = body.reordered ? { reorderedAt: new Date(), reorderedQty: typeof qty === "number" ? qty : null, reorderedEk: typeof ek === "number" ? Math.round(ek * 100) / 100 : null } : { reorderedAt: null, reorderedQty: null, reorderedEk: null };
  const res = await prisma.article.updateMany({ where: { id }, data });
  if (res.count === 0) return NextResponse.json({ error: "Artikel nicht gefunden" }, { status: 404 });
  for (const p of ["/", "/sortiment", "/bestellungen"]) revalidatePath(p);
  return NextResponse.json({ ok: true });
}
