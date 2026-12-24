import { NextResponse, type NextRequest } from "next/server";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ek = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 100000 ? Math.round(v * 100) / 100 : null);

/**
 * Einkauf von Hand korrigieren (Chris, 24.12.2026): zwei Lieferungen zu zwei Preisen zwischen zwei Abgleichen kommen als ein Zugang an.
 * Body `{ unitEk }` setzt den EK dieses Einkaufs. Body `{ split: { qty, unitEk } }` teilt `qty` Stück mit eigenem EK ab (Rest bleibt, Versand anteilig).
 * Noch unbestätigte Steuer-Lose folgen (EK bzw. Menge); der Artikel-EK in Billbee bleibt unberührt.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { unitEk?: unknown; split?: { qty?: unknown; unitEk?: unknown } } | null;
  const p = await prisma.purchase.findUnique({ where: { id } });
  if (!p) return NextResponse.json({ error: "Einkauf nicht gefunden" }, { status: 404 });

  if (body?.split) {
    const qty = typeof body.split.qty === "number" && Number.isInteger(body.split.qty) ? body.split.qty : null;
    const newEk = ek(body.split.unitEk);
    if (qty === null || qty < 1 || qty >= p.qty || newEk === null) return NextResponse.json({ error: "split.qty (1 bis Menge−1) und split.unitEk (>0) erforderlich" }, { status: 400 });
    const shipNew = Math.round(((p.buyShipping * qty) / p.qty) * 100) / 100;
    const created = await prisma.$transaction(async (tx) => {
      await tx.purchase.update({ where: { id }, data: { qty: p.qty - qty, buyShipping: Math.round((p.buyShipping - shipNew) * 100) / 100 } });
      const n = await tx.purchase.create({ data: { articleId: p.articleId, date: p.date, qty, unitEk: newEk, buyShipping: shipNew, source: p.source } });
      const lot = await tx.stockLot.findFirst({ where: { purchaseId: id, topfBestaetigt: null } });
      if (lot && lot.rest === lot.menge && lot.menge > qty) {
        await tx.stockLot.update({ where: { id: lot.id }, data: { menge: lot.menge - qty, rest: lot.rest - qty } });
        await tx.stockLot.create({ data: { articleId: lot.articleId, topf: lot.topf, menge: qty, rest: qty, ekBrutto: newEk, herkunft: lot.herkunft, purchaseId: n.id, am: lot.am } });
      }
      return n;
    });
    revalidatePath("/sortiment");
    return NextResponse.json({ ok: true, id: created.id });
  }

  const newEk = ek(body?.unitEk);
  if (newEk === null) return NextResponse.json({ error: "unitEk (>0) oder split erforderlich" }, { status: 400 });
  await prisma.purchase.update({ where: { id }, data: { unitEk: newEk } });
  await prisma.stockLot.updateMany({ where: { purchaseId: id, topfBestaetigt: null }, data: { ekBrutto: newEk } });
  revalidatePath("/sortiment");
  return NextResponse.json({ ok: true });
}
