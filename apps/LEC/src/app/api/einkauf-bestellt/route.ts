import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Einkaufskorb „bestellt“: setzt für alle Positionen „gerade nachbestellt“ mit der Menge. Gleiche Markierung wie
 * `/api/article-reordered/[id]` (Datum und Menge am Artikel; sie setzt sich beim Billbee-Abruf zurück, sobald der Bestand steigt).
 * Body: `{ positionen: [{ id, qty }] }`.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { positionen?: unknown } | null;
  const list = body?.positionen;
  if (!Array.isArray(list) || list.length === 0 || list.length > 2000) return NextResponse.json({ error: "positionen (Liste mit id und qty) fehlt" }, { status: 400 });
  const items: { id: string; qty: number }[] = [];
  for (const p of list) {
    const o = p && typeof p === "object" ? (p as Record<string, unknown>) : {};
    if (typeof o.id !== "string" || !o.id || !(typeof o.qty === "number" && Number.isInteger(o.qty) && o.qty >= 1 && o.qty <= 10000)) {
      return NextResponse.json({ error: "Jede Position braucht id und qty (ganze Zahl von 1 bis 10000)" }, { status: 400 });
    }
    items.push({ id: o.id, qty: o.qty });
  }
  const now = new Date();
  const results = await prisma.$transaction(items.map((i) => prisma.article.updateMany({ where: { id: i.id }, data: { reorderedAt: now, reorderedQty: i.qty } })));
  for (const p of ["/", "/sortiment", "/empfehlungen", "/bestellungen", "/einkauf", "/heute"]) revalidatePath(p);
  return NextResponse.json({ ok: true, gesetzt: results.reduce((s, r) => s + r.count, 0) });
}
