import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { setzeArtikelJetzt } from "@/lib/ads/anzeigenAutomatik";
import { beendeSichtbarkeit, standSichtbarkeit, startSichtbarkeit, vorschauSichtbarkeit } from "@/lib/experiments/sichtbarkeitStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stand des Sichtbarkeitstests (Auswertung) und die Vorschau, wer heute dabei wäre. Nur Datenbank. */
export async function GET() {
  const [stand, vorschau] = await Promise.all([standSichtbarkeit(prisma), vorschauSichtbarkeit(prisma)]);
  return NextResponse.json({ stand, vorschau });
}

/**
 * { action: "start", ohneVergleich?: true } startet den Sichtbarkeitstest (Chris 15.12.2026) und überträgt die Testsätze sofort zu eBay;
 * { action: "ende", id, zurueck: true|false } beendet ihn (zurück: Testgruppen auf den Satz davor, sofort zu eBay).
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    if (b?.action === "start") {
      const s = await startSichtbarkeit(prisma, new Date(), { ohneVergleich: b.ohneVergleich === true });
      const ids = Object.keys(s.params.testRates);
      const ebay = await setzeArtikelJetzt(prisma, ids, "Sichtbarkeitstest (Start)").catch((e: unknown) => ({ fehler: e instanceof Error ? e.message : "Fehler beim Setzen" }));
      revalidatePath("/tests");
      revalidatePath("/anzeigen");
      return NextResponse.json({ ok: true, id: s.id, endsAt: s.endsAt, testArtikel: ids.length, vergleich: s.params.arme.vergleich.length, ebay: ebay && "zaehler" in ebay ? ebay.zaehler : ebay });
    }
    if (b?.action === "ende" && typeof b.id === "string") {
      const ids = await beendeSichtbarkeit(prisma, b.id, b.zurueck === true);
      const ebay = ids.length ? await setzeArtikelJetzt(prisma, ids, "Sichtbarkeitstest (Ende)").catch(() => null) : null;
      revalidatePath("/tests");
      revalidatePath("/anzeigen");
      return NextResponse.json({ ok: true, zurueck: ids.length, ebay: ebay ? ebay.zaehler : null });
    }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Fehlgeschlagen." }, { status: 400 });
  }
  return NextResponse.json({ error: "action: start oder ende (mit id, zurueck)" }, { status: 400 });
}
