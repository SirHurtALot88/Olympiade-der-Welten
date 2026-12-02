import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadSortimentCached } from "@/lib/dashboard/sortimentCache";
import { hiddenSortimentRows } from "@/lib/dashboard/sortimentSplit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Die ausgeblendeten Sortiment-Zeilen (U2): die Seite schickt sie nicht mit, der Browser holt sie erst, wenn „Ausgeblendete“,
 * „Bei eBay beendet“ oder ein Direktlink auf einen ausgeblendeten Artikel sie braucht. Dieselben Zeilen aus demselben Zwischenspeicher.
 */
export async function GET() {
  const { rows } = await loadSortimentCached(prisma);
  return NextResponse.json({ rows: hiddenSortimentRows(rows) });
}
