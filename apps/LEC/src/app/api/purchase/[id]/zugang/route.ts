import { NextResponse, type NextRequest } from "next/server";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { bestaetigeZugang, lehneZugangAb } from "@/lib/tax/zugangBestaetigen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Unbestätigten Zugang entscheiden (Chris 02.01.2027): Body `{ aktion: "bestaetigen" | "ablehnen" }`. Bestätigen = echter Wareneingang (zählt in
 * Einkaufssummen, FIFO-EK und Steuer-Losen), ablehnen = Fehlbuchung (Menge 0, nichts wird gelöscht).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { aktion?: unknown } | null;
  if (body?.aktion !== "bestaetigen" && body?.aktion !== "ablehnen") return NextResponse.json({ error: "aktion: bestaetigen oder ablehnen" }, { status: 400 });
  const ok = body.aktion === "bestaetigen" ? await bestaetigeZugang(prisma, id) : await lehneZugangAb(prisma, id);
  if (!ok) return NextResponse.json({ error: "Kein unbestätigter Zugang (schon entschieden?)" }, { status: 404 });
  revalidatePath("/steuer");
  revalidatePath("/sortiment");
  return NextResponse.json({ ok: true });
}
