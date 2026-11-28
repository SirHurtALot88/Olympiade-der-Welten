import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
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
  const body = (await req.json().catch(() => null)) as { reordered?: unknown; qty?: unknown } | null;
  if (typeof body?.reordered !== "boolean") return NextResponse.json({ error: "reordered (true/false) fehlt" }, { status: 400 });
  const qty = body.qty;
  if (qty !== undefined && qty !== null && !(typeof qty === "number" && Number.isInteger(qty) && qty >= 1 && qty <= 10000)) {
    return NextResponse.json({ error: "qty muss eine ganze Zahl von 1 bis 10000 sein" }, { status: 400 });
  }
  const data = body.reordered ? { reorderedAt: new Date(), reorderedQty: typeof qty === "number" ? qty : null } : { reorderedAt: null, reorderedQty: null };
  const res = await prisma.article.updateMany({ where: { id }, data });
  if (res.count === 0) return NextResponse.json({ error: "Artikel nicht gefunden" }, { status: 404 });
  for (const p of ["/", "/sortiment", "/empfehlungen", "/bestellungen"]) revalidatePath(p);
  return NextResponse.json({ ok: true });
}
