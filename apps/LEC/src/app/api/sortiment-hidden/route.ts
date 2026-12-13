import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadSortimentCached } from "@/lib/dashboard/sortimentCache";
import { hiddenSortimentRows, ruhendeSortimentRows } from "@/lib/dashboard/sortimentSplit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Die ausgeblendeten Sortiment-Zeilen (U2): die Seite schickt sie nicht mit, der Browser holt sie erst, wenn „Ausgeblendete“,
 * „Bei eBay beendet“ oder ein Direktlink auf einen ausgeblendeten Artikel sie braucht. Dieselben Zeilen aus demselben Zwischenspeicher.
 */
export async function GET(req: NextRequest) {
  const { rows } = await loadSortimentCached(prisma);
  // ?teil=ruhend: ausgelaufene Zeilen ohne Bestand (Chris 12.12.2026, schnelleres erstes Laden), sonst die ausgeblendeten.
  if (req.nextUrl.searchParams.get("teil") === "ruhend") return NextResponse.json({ rows: ruhendeSortimentRows(rows) });
  return NextResponse.json({ rows: hiddenSortimentRows(rows) });
}
