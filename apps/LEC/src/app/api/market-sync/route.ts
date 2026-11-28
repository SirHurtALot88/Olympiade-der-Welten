import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getMarketSyncState, startMarketSync } from "@/lib/market/runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const s = getMarketSyncState();
  return NextResponse.json({ running: s.running, lastFinishedAt: s.lastReport?.finishedAt || null, lastError: s.lastError });
}

/** Cardmarket-Marktwerte jetzt neu holen (laeuft im Hintergrund). Login-geschuetzt. */
export async function POST() {
  const started = startMarketSync(prisma);
  return NextResponse.json({ started }, { status: 202 });
}
