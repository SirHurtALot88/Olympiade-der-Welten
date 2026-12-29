import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeLagerwertVerlauf, trageLagerwertNach } from "@/lib/ebay/lagerwertVerlauf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Wöchentlich festgehaltener Wert der aktiven eBay-Angebote (Verlauf). */
export async function GET() {
  return NextResponse.json({ verlauf: await ladeLagerwertVerlauf(prisma) });
}

/** Messpunkt von Hand nachtragen, z. B. aus dem eBay-Verkäufer-Cockpit abgelesen: { at, angebote, gesamt, stueck, notiz? }. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { at?: string; angebote?: number; gesamt?: number; stueck?: number; notiz?: string } | null;
  const ok = b && typeof b.angebote === "number" && typeof b.gesamt === "number" && typeof b.stueck === "number" && b.at && Number.isFinite(Date.parse(b.at));
  if (!ok) return NextResponse.json({ error: "bad_request", message: "Erwartet: at (ISO), angebote, gesamt, stueck." }, { status: 400 });
  const punkt = await trageLagerwertNach(prisma, { at: new Date(b.at as string).toISOString(), angebote: b.angebote as number, gesamt: b.gesamt as number, stueck: b.stueck as number, notiz: b.notiz });
  return NextResponse.json({ ok: true, punkt });
}
