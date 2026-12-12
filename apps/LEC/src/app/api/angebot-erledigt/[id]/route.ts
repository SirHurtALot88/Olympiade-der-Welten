import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { loadAngebotErledigt, saveAngebotErledigt, withAngebotErledigt } from "@/lib/traffic/angebotErledigt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);

/**
 * Hakt das Angebot im Angebots-Check ab (done=true, mit den Zahlen von jetzt) oder nimmt den Haken zurück.
 * Der Artikel fällt 30 Tage aus der Aufgabe „Angebot prüfen“; der Vermerk liegt in AppSetting (angebotErledigt).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { done?: unknown; views?: unknown; impressions?: unknown; sold?: unknown; reportAt?: unknown } | null;
  if (!body || typeof body.done !== "boolean") return NextResponse.json({ error: "done (boolean) fehlt" }, { status: 400 });
  const exists = await prisma.article.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: "Artikel nicht gefunden" }, { status: 404 });
  const map = await loadAngebotErledigt(prisma);
  if (body.done) {
    const views = count(body.views);
    const impressions = count(body.impressions);
    const sold = count(body.sold);
    if (views === null || impressions === null || sold === null) return NextResponse.json({ error: "views, impressions und sold (Zahlen) fehlen" }, { status: 400 });
    const reportAt = typeof body.reportAt === "string" && /^\d{4}-\d{2}-\d{2}/.test(body.reportAt) ? body.reportAt.slice(0, 10) : "";
    await saveAngebotErledigt(prisma, withAngebotErledigt(map, id, { at: new Date().toISOString(), views, impressions, sold, reportAt }));
  } else {
    await saveAngebotErledigt(prisma, withAngebotErledigt(map, id, null));
  }
  for (const p of ["/", "/sortiment"]) revalidatePath(p);
  return NextResponse.json({ ok: true, done: body.done });
}
