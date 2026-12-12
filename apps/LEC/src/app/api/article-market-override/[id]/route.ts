import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Marktwert von Hand (Chris, 30.11.): `value` in EUR je Artikel setzt ihn (gilt 180 Tage, dann zählt wieder die Preisliste; ab 30 Tagen Hinweis, wenn die Preisliste ≥ 10 % abweicht),
 * `value: null` nimmt ihn zurück.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { value?: unknown } | null;
  const v = body?.value;
  if (v !== null && !(typeof v === "number" && Number.isFinite(v) && v > 0 && v <= 100_000)) {
    return NextResponse.json({ error: "value muss eine Zahl über 0 (EUR je Artikel) oder null sein" }, { status: 400 });
  }
  const data = v === null ? { marketOverride: null, marketOverrideAt: null } : { marketOverride: Math.round((v as number) * 100) / 100, marketOverrideAt: new Date() };
  const res = await prisma.article.updateMany({ where: { id }, data });
  if (res.count === 0) return NextResponse.json({ error: "Artikel nicht gefunden" }, { status: 404 });
  for (const p of ["/", "/sortiment", "/bestellungen"]) revalidatePath(p);
  return NextResponse.json({ ok: true });
}
