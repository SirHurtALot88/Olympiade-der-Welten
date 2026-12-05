import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { DEFAULT_SETTINGS } from "@/lib/forecast/defaults";
import { cleanUstRegel } from "@/lib/tax/zahlung";
import { cleanAdjustments, cleanFactors, isNum, loadUstRegel, SZENARIO } from "@/lib/forecast/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stellschrauben und Anpassungen des Forecasts speichern (Szenario "Basis"). Das festgeschriebene Budget bleibt unberührt. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { settings?: Record<string, unknown>; adjustments?: unknown; faktoren?: unknown; ustZahlung?: unknown } | null;
  const s = body?.settings;
  if (!s || typeof s !== "object") return NextResponse.json({ error: "settings fehlt" }, { status: 400 });
  for (const k of Object.keys(DEFAULT_SETTINGS)) if (!isNum(s[k])) return NextResponse.json({ error: `settings.${k} muss eine Zahl sein` }, { status: 400 });
  const adj = cleanAdjustments(body?.adjustments);
  if (!adj) return NextResponse.json({ error: "adjustments ungültig" }, { status: 400 });
  const faktoren = body?.faktoren === undefined ? undefined : cleanFactors(body.faktoren);
  if (body?.faktoren !== undefined && !faktoren) return NextResponse.json({ error: "faktoren: je Jahr (2027, 2028) zwölf Zahlen von 0,2 bis 3" }, { status: 400 });
  const settings: Record<string, unknown> = {};
  for (const k of Object.keys(DEFAULT_SETTINGS)) settings[k] = s[k] as number;
  if (faktoren) settings.faktoren = faktoren;
  // Fehlt die Regel im Aufruf (älterer Client), bleibt die gespeicherte erhalten.
  settings.ustZahlung = body?.ustZahlung === undefined ? await loadUstRegel(prisma) : cleanUstRegel(body.ustZahlung);
  await prisma.forecastSzenario.upsert({
    where: { name: SZENARIO },
    create: { name: SZENARIO, settings: JSON.stringify(settings), adjustments: JSON.stringify(adj) },
    update: { settings: JSON.stringify(settings), adjustments: JSON.stringify(adj) },
  });
  revalidatePath("/forecast");
  return NextResponse.json({ ok: true });
}
