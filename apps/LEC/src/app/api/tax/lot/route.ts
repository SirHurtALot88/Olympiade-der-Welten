import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { setzeTopf } from "@/lib/tax/lotsSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ lotId, topf: "19" | "25a" }`: Topf eines Zugangs-Loses setzen und bestätigen (mit USt-Rechnung 19 %, ohne § 25a). */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { lotId?: unknown; topf?: unknown } | null;
  if (!b || typeof b.lotId !== "string" || (b.topf !== "19" && b.topf !== "25a")) return NextResponse.json({ error: "Los und Topf (19 oder 25a) fehlen." }, { status: 400 });
  const r = await setzeTopf(prisma, b.lotId, b.topf);
  if (!r.ok) return NextResponse.json({ error: "Dieses Los lässt sich nicht umstellen (Stichtag-Los oder unbekannt)." }, { status: 409 });
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true, verkauft: r.verkauft });
}
