import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeVerkaufTabelle } from "@/lib/verkaeufe/speicher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Die Tabelle „eBay Verkäufe“ (Eingaben als Rohtext; berechnete Spalten rechnet `berechneZeile`). Auch mit Agent-Token lesbar. */
export async function GET() {
  return NextResponse.json({ tabelle: await ladeVerkaufTabelle(prisma) });
}
