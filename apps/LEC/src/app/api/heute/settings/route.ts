import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { cleanSettings } from "@/lib/report/morning";
import { loadMorningSettings, saveMorningSettings } from "@/lib/report/store";
import { notifyPriceMoves } from "@/lib/market/priceAlert";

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
  const wasInReport = (await loadMorningSettings(prisma)).marketAlertsInReport;
  const next = cleanSettings(cur);
  await saveMorningSettings(prisma, next);
  // Von „im Bericht“ auf „eigene Meldung“: Bewegungen der letzten Tage, die noch in keinem Bericht standen, jetzt einmal als Meldung schicken.
  if (wasInReport && !next.marketAlertsInReport) await notifyPriceMoves(prisma, new Date(), undefined, false, 7 * 24).catch(() => undefined);
  revalidatePath("/heute");
  return NextResponse.json({ ok: true, settings: next });
}
