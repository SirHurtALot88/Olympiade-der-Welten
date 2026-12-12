import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadSortimentCached } from "@/lib/dashboard/sortimentCache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Eine Sortiment-Zeile für den Artikel-Drawer außerhalb des Sortiments (Chris 09.12.2026: den Drawer auch auf „Heute“, ohne die Seite zu
 * wechseln). Dieselbe Zeile wie im Sortiment (gemeinsamer Zwischenspeicher), nur lesend.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadSortimentCached(prisma);
  const row = data.rows.find((r) => r.articleId === id);
  if (!row) return NextResponse.json({ message: "Artikel nicht im Sortiment" }, { status: 404 });
  const v = data.imageVersions[id];
  return NextResponse.json({ row, imageSrc: v ? `/api/article-image/${encodeURIComponent(id)}?v=${encodeURIComponent(v)}` : null });
}
