import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { istDatum, ladeAuszahlungen, ladeSammelbeleg } from "@/lib/tax/sammelbelegLoad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Nur lesend. `GET /api/tax/sammelbeleg?von=2027-01-01&bis=2027-02-01` listet die eBay-Auszahlungen (bis ausschließlich),
 * `GET /api/tax/sammelbeleg?payout=<id>` liefert den Sammelbeleg einer Auszahlung als JSON (Seite: /steuer/sammelbeleg).
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  try {
    const payout = p.get("payout");
    if (payout) return NextResponse.json(await ladeSammelbeleg(prisma, payout));
    const von = p.get("von") ?? "";
    const bis = p.get("bis") ?? "";
    if (!istDatum(von) || !istDatum(bis) || bis <= von) return NextResponse.json({ error: "payout=<id> oder von und bis (JJJJ-MM-TT, bis nach von)" }, { status: 400 });
    return NextResponse.json(await ladeAuszahlungen(prisma, von, bis));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
