import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { widgetDaten } from "@/lib/ranking/widget";
import { widgetErlaubt } from "@/lib/ranking/widgetZugang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Game Ranking: Widget-Daten als JSON (öffentlicher Pfad, nur mit Widget-Schlüssel ?t=). */
export async function GET(req: NextRequest) {
  if (!(await widgetErlaubt(req))) return NextResponse.json({ error: "Link ungültig oder abgeschaltet" }, { status: 404 });
  return NextResponse.json(await widgetDaten(prisma, 8), { headers: { "Cache-Control": "no-store" } });
}
