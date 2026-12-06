import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getDoc } from "@/lib/ranking/store";
import { WIDGET_PFAD, widgetDaten } from "@/lib/ranking/widget";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Game Ranking: was das Widget gerade zeigt (mehr Einträge) plus Ausgeblendetes, für den Reiter „Widget“. Hinter dem Login. */
export async function GET() {
  const [daten, w] = await Promise.all([widgetDaten(prisma, 20), getDoc(prisma, WIDGET_PFAD)]);
  return NextResponse.json({ ...daten, ausgeblendet: w?.data.ausgeblendet ?? {}, namen: w?.data.namen ?? {} });
}
