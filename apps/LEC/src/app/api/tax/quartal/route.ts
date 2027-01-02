import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { currentQuarter, loadQuarterTax } from "@/lib/tax/load";
import { parseQuarter } from "@/lib/tax/quarter";
import { dayKey } from "@/lib/orders/days";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Nur lesen: Quartalsrechnung der Steuerseite (nach Töpfen) für den Agenten-Lesezugang. GET /api/tax/quartal?q=2027-Q1 */
export async function GET(req: NextRequest) {
  const id = parseQuarter(req.nextUrl.searchParams.get("q")) ?? currentQuarter();
  return NextResponse.json({ quartal: await loadQuarterTax(prisma, id, dayKey(new Date().toISOString())) });
}
