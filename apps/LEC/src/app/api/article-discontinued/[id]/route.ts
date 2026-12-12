import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function setze(params: Promise<{ id: string }>, wert: Date | null) {
  const { id } = await params;
  const res = await prisma.article.updateMany({ where: { id }, data: { discontinuedAt: wert } });
  if (res.count === 0) return NextResponse.json({ error: "Artikel nicht gefunden" }, { status: 404 });
  for (const p of ["/", "/sortiment", "/einkauf", "/bestellungen", "/heute"]) revalidatePath(p);
  return NextResponse.json({ ok: true, discontinuedAt: wert ? wert.toISOString() : null });
}

/** „Ausgelaufen, nicht mehr nachbestellen“ (Einkauf): setzt `discontinuedAt` auf jetzt. Ein späterer Verkauf macht den Artikel von selbst wieder normal. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return setze(params, new Date());
}

/** Nimmt das Abhaken zurück. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return setze(params, null);
}
