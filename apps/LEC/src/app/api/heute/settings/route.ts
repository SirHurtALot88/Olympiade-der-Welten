import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { cleanSettings } from "@/lib/report/morning";
import { loadMorningSettings, saveMorningSettings } from "@/lib/report/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** { hour?: 0..23, marketAlertsInReport?: boolean } ändert die Einstellungen des Morgenberichts; fehlende Felder bleiben. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "Eingabe fehlt." }, { status: 400 });
  const cur = await loadMorningSettings(prisma);
  if (b.hour !== undefined) {
    const h = Number(b.hour);
    if (!Number.isInteger(h) || h < 0 || h > 23) return NextResponse.json({ error: "Stunde muss zwischen 0 und 23 liegen." }, { status: 400 });
    cur.hour = h;
  }
  if (typeof b.marketAlertsInReport === "boolean") cur.marketAlertsInReport = b.marketAlertsInReport;
  const next = cleanSettings(cur);
  await saveMorningSettings(prisma, next);
  revalidatePath("/heute");
  return NextResponse.json({ ok: true, settings: next });
}
