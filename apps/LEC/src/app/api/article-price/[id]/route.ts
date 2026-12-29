import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { EbayError } from "@/lib/ebay/oauth";
import { leseEbayPreis, setzeEbayPreis } from "@/lib/ebay/price";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** `{ price }`: VK des Artikels direkt bei eBay setzen (nur der Preis, nie der Bestand). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { price?: unknown } | null;
  const price = typeof body?.price === "number" ? body.price : NaN;
  try {
    const r = await setzeEbayPreis(prisma, id, price);
    for (const p of ["/", "/sortiment", "/heute"]) revalidatePath(p);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Preis nicht gesetzt.";
    return NextResponse.json({ error: "price_failed", message }, { status: e instanceof EbayError ? 422 : 500 });
  }
}

/** Nur lesen: der Preis jetzt bei eBay. Die Seite „Heute“ fragt ihn nach einem Server- oder Verbindungsfehler beim Setzen ab, um zu zeigen, ob der Preis gesetzt ist. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    return NextResponse.json({ ok: true, ...(await leseEbayPreis(prisma, id)) });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Preis nicht gelesen.";
    return NextResponse.json({ error: "price_read_failed", message }, { status: e instanceof EbayError ? 422 : 500 });
  }
}
