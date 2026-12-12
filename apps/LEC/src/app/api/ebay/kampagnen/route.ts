import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { pruefeKampagnen } from "@/lib/ebay/kampagnen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Kampagnen-Prüfung (nur lesend bei eBay): Art der Kampagnen und ob Sätze je Angebot ohne Umbau gehen. */
export async function POST() {
  try {
    return NextResponse.json({ ok: true, result: await pruefeKampagnen(prisma) });
  } catch (e) {
    return NextResponse.json({ error: "kampagnen_failed", message: e instanceof Error ? e.message : "Prüfung fehlgeschlagen." }, { status: 502 });
  }
}
