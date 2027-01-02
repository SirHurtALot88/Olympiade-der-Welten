import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeVerkaufTabelle } from "@/lib/verkaeufe/speicher";
import { ladeAutoDaten } from "@/lib/verkaeufe/autoLauf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Die Tabelle „eBay Verkäufe“ (Eingaben als Rohtext, `auto` = automatisch von eBay geholte vorläufige Werte je Monat, gelten nur in leeren Zellen; berechnete Spalten rechnet `berechneZeile`). Auch mit Agent-Token lesbar. */
export async function GET() {
  return NextResponse.json({ tabelle: await ladeVerkaufTabelle(prisma), auto: await ladeAutoDaten(prisma) });
}
