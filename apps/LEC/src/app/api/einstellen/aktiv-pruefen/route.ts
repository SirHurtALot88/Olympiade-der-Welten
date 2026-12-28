import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { getAccessToken } from "@/lib/ebay/oauth";
import { fetchActiveListings } from "@/lib/ebay/trading";
import { findeAktiveDoppelte } from "@/lib/einstellen/doppelt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Nur lesen: ist die Karte bei eBay gerade aktiv? `?karten=CODE|Name|Seltenheit|Pack,CODE|…` (Seltenheit und Pack optional).
 * Vergleicht mit der frischen Liste der aktiven eBay-Angebote (nicht mit dem Aktiv-Feld in LEC), derselbe Vergleich wie die Sperre beim Einstellen.
 */
export async function GET(req: NextRequest) {
  const roh = (req.nextUrl.searchParams.get("karten") ?? "").split(",").map((x) => x.split("|").map((y) => y.trim())).filter((x) => x[0]);
  if (roh.length === 0 || roh.length > 60) return NextResponse.json({ error: "karten fehlt (CODE|Name|Seltenheit|Pack, höchstens 60)" }, { status: 400 });
  try {
    const listings = await fetchActiveListings(await getAccessToken(prisma));
    return NextResponse.json({
      ok: true,
      aktiveAngebote: listings.length,
      karten: roh.map(([code, name, seltenheit, pack]) => ({ code, name, seltenheit: seltenheit || null, treffer: findeAktiveDoppelte(listings, { code, name: name ?? "", seltenheit: seltenheit || null, pack: Number(pack) || 1 }) })),
    });
  } catch (e) {
    return NextResponse.json({ error: "ebay", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
