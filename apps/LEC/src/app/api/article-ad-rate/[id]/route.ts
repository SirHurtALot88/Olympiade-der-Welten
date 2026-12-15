import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { setHandRate } from "@/lib/ads/rates";
import { HAND_RATE_MAX, RATE_MIN } from "@/lib/ads/step";
import { setzeSaetze } from "@/lib/ebay/anzeigenSetzen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * `{ rate }`: Anzeigensatz des Artikels von Hand setzen (2 bis 20 %, Chris 15.12.2026) und sofort bei eBay setzen (nur der Satz, nie Preis
 * oder Bestand). Der Satz wird zuerst als Handsatz gespeichert; schlägt eBay fehl, holt der nächste Abgleich der Automatik ihn nach.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { rate?: unknown } | null;
  const rate = typeof body?.rate === "number" ? body.rate : Number(String(body?.rate ?? "").replace(",", "."));
  if (!Number.isFinite(rate) || rate < RATE_MIN || rate > HAND_RATE_MAX) {
    return NextResponse.json({ error: "rate_invalid", message: `Der Satz muss zwischen ${RATE_MIN} und ${HAND_RATE_MAX} % liegen.` }, { status: 400 });
  }
  const art = await prisma.article.findUnique({ where: { id }, select: { id: true, nameRaw: true, ebayItemId: true, ebayActive: true } });
  if (!art) return NextResponse.json({ error: "not_found", message: "Artikel nicht gefunden." }, { status: 404 });
  const saved = await setHandRate(prisma, id, rate);
  for (const p of ["/", "/sortiment", "/anzeigen"]) revalidatePath(p);
  if (!art.ebayItemId || !art.ebayActive) {
    return NextResponse.json({ ok: true, rate: saved, ebay: false, message: "Satz gespeichert; kein aktives eBay-Angebot, daher nichts gesetzt." });
  }
  try {
    const erg = await setzeSaetze(prisma, [{ listingId: art.ebayItemId, satz: saved, name: art.nameRaw }], { wer: "Handsatz im Artikel" });
    const e = erg.eintraege.find((x) => x.listingId === art.ebayItemId);
    if (!e || e.status === "fehler" || e.status === "blockiert") {
      return NextResponse.json({ error: "ebay_failed", message: `Satz gespeichert, aber bei eBay nicht gesetzt: ${e?.hinweis ?? "unbekannter Fehler"}. Der nächste Abgleich versucht es erneut.`, rate: saved }, { status: 422 });
    }
    if (e.status === "beendet") return NextResponse.json({ ok: true, rate: saved, ebay: false, message: "Satz gespeichert; das Angebot ist bei eBay beendet." });
    return NextResponse.json({ ok: true, rate: saved, ebay: true, status: e.status, alt: e.alt });
  } catch (err) {
    return NextResponse.json({ error: "ebay_failed", message: `Satz gespeichert, aber bei eBay nicht gesetzt: ${err instanceof Error ? err.message : "Fehler"}.`, rate: saved }, { status: 422 });
  }
}
