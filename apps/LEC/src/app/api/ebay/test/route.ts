import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { runT1 } from "@/lib/ebay/t1";
import { EbayError } from "@/lib/ebay/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** T1: eigene aktive Angebote lesen und mit den LEC-Artikeln abgleichen. Nur lesend bei eBay. */
export async function POST() {
  try {
    return NextResponse.json({ ok: true, result: await runT1(prisma) });
  } catch (e) {
    const message = e instanceof Error ? e.message : "T1 fehlgeschlagen.";
    return NextResponse.json({ error: "t1_failed", message }, { status: e instanceof EbayError ? 422 : 500 });
  }
}
