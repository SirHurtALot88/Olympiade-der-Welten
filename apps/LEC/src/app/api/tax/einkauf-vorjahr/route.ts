import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { vorjahrKey } from "@/lib/tax/einkaufAbgleichLoad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * { jahr, betrag } speichert den Startwert des Abgleichs Wareneinkauf: Privatkäufe (brutto, mit Versand), die im Vorjahr bezahlt wurden
 * und erst in `jahr` eingegangen sind (lib/tax/einkaufAbgleich.ts). 0 löscht den Wert. Nur Anzeige auf /steuer.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { jahr?: unknown; betrag?: unknown } | null;
  const jahr = typeof b?.jahr === "number" ? b.jahr : NaN;
  const betrag = typeof b?.betrag === "number" ? Math.round(b.betrag * 100) / 100 : NaN;
  if (!Number.isInteger(jahr) || jahr < 2026 || jahr > 2100 || !Number.isFinite(betrag) || betrag < 0 || betrag > 100_000) {
    return NextResponse.json({ error: "Jahr und Betrag (0 oder mehr, in Euro) fehlen." }, { status: 400 });
  }
  const key = vorjahrKey(jahr);
  if (betrag === 0) await prisma.appSetting.deleteMany({ where: { key } });
  else await prisma.appSetting.upsert({ where: { key }, create: { key, value: String(betrag) }, update: { value: String(betrag) } });
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true, jahr, betrag });
}
