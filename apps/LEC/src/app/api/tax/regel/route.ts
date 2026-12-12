import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { saveUstRegel } from "@/lib/tax/zahlplan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * { modus: "quartal" | "monat", dfv: boolean } speichert den Turnus der Umsatzsteuer-Voranmeldung und die Dauerfristverlängerung.
 * Gleicher Speicherort wie bisher (Forecast-Szenario, `ustZahlung`): Steuer-Reiter, Banner, Morgenbericht und Forecast lesen dieselbe Regel.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { modus?: unknown; dfv?: unknown } | null;
  if (!b || (b.modus !== "quartal" && b.modus !== "monat") || typeof b.dfv !== "boolean") {
    return NextResponse.json({ error: "Turnus (quartal oder monat) und Dauerfristverlängerung (ja oder nein) fehlen." }, { status: 400 });
  }
  const regel = await saveUstRegel(prisma, { modus: b.modus, dfv: b.dfv });
  revalidatePath("/steuer");
  revalidatePath("/forecast");
  revalidatePath("/heute");
  return NextResponse.json({ ok: true, regel });
}
