import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { setzeTopf } from "@/lib/tax/lotsSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ lotId, topf: "19" | "25a" }`: Topf eines Zugangs-Loses umstellen (Nachkauf ausdrücklich 19 % oder zurück auf § 25a). */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { lotId?: unknown; topf?: unknown } | null;
  if (!b || typeof b.lotId !== "string" || (b.topf !== "19" && b.topf !== "25a")) return NextResponse.json({ error: "Los und Topf (19 oder 25a) fehlen." }, { status: 400 });
  if (!(await setzeTopf(prisma, b.lotId, b.topf))) return NextResponse.json({ error: "Dieses Los lässt sich nicht umstellen (Stichtag-Los oder unbekannt)." }, { status: 409 });
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true });
}
