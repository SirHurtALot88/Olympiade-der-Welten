import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { autoLauf } from "@/lib/verkaeufe/autoLauf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Läuft den automatischen Eintrag (Umsatz und Kosten bis gestern von eBay) sofort, wie sonst jeden Morgen. Schreibt nie über Handwerte. */
export async function POST() {
  try {
    const r = await autoLauf(prisma);
    revalidatePath("/verkaeufe");
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
