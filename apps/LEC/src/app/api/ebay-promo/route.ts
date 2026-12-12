import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { loadAdRate, loadEbayPromo, saveAdRate, saveEbayPromo } from "@/lib/orders/ebayPromo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Gebuehrenaktion von eBay: aktuell gespeicherter Stand. `promo: null` = aus. */
export async function GET() {
  return NextResponse.json({ promo: await loadEbayPromo(prisma), adPercent: Math.round((await loadAdRate(prisma)) * 1000) / 10 });
}

/** Aktion speichern: { enabled, ratePercent, fixedPerOrder, until|null }; optional adPercent. Allein { adPercent } ändert nur den Anzeigensatz. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { enabled?: unknown; ratePercent?: unknown; fixedPerOrder?: unknown; until?: unknown; adPercent?: unknown } | null;
  // Nur { adPercent } speichert allein den Anzeigensatz (Knopf „als Anzeigensatz übernehmen“ beim Kampagnenbericht); die Gebührenaktion bleibt, wie sie ist.
  const adOnly = !!b && b.enabled === undefined && b.adPercent !== undefined;
  if (!b || (!adOnly && typeof b.enabled !== "boolean")) return NextResponse.json({ error: "enabled (true/false) fehlt" }, { status: 400 });
  if (b.adPercent !== undefined) {
    const ad = Number(b.adPercent);
    if (!(ad >= 0 && ad < 50)) return NextResponse.json({ error: "Anzeigen-Satz muss zwischen 0 und 50 Prozent liegen" }, { status: 400 });
    await saveAdRate(prisma, ad / 100);
  }
  if (adOnly) {
    revalidatePath("/bestellungen");
    return NextResponse.json({ ok: true, promo: await loadEbayPromo(prisma), adPercent: Math.round((await loadAdRate(prisma)) * 1000) / 10 });
  }
  if (!b.enabled) {
    await saveEbayPromo(prisma, null);
  } else {
    const ratePercent = Number(b.ratePercent);
    const fixed = Number(b.fixedPerOrder);
    const until = b.until === null || b.until === undefined || b.until === "" ? null : String(b.until);
    if (!(ratePercent >= 0 && ratePercent < 50)) return NextResponse.json({ error: "Satz (Prozent) muss zwischen 0 und 50 liegen" }, { status: 400 });
    if (!(fixed >= 0 && fixed < 5)) return NextResponse.json({ error: "Fixbetrag muss zwischen 0 und 5 € liegen" }, { status: 400 });
    if (until !== null && !/^\d{4}-\d{2}-\d{2}$/.test(until)) return NextResponse.json({ error: "Enddatum als JJJJ-MM-TT" }, { status: 400 });
    await saveEbayPromo(prisma, { rate: ratePercent / 100, fixedPerOrder: fixed, until });
  }
  for (const p of ["/bestellungen"]) revalidatePath(p);
  return NextResponse.json({ ok: true, promo: await loadEbayPromo(prisma), adPercent: Math.round((await loadAdRate(prisma)) * 1000) / 10 });
}
