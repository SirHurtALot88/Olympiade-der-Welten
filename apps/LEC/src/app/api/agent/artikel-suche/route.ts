import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { angebotStatus } from "@/lib/ebay/angebotStatus";
import { loadArtikelVerlauf } from "@/lib/ads/vergleichLoad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Nur lesend, für Agenten mit Token (GET unter /api): Artikelsuche nach Name, Set-Code, eBay-Artikelnummer oder Artikel-ID, auch ausgeblendete und ruhende Artikel.
 * `?q=MZMU-DE012` (mindestens 3 Zeichen), `&limit=` (Vorgabe 10, höchstens 25). Je Treffer die Stammdaten inkl. echtem eBay-Status (ebayStatus laeuft/beendet/unbekannt, vorgemerkt; `active` ist nur das LEC-Flag); bei höchstens 5 Treffern
 * zusätzlich der Anzeigen-Verlauf und die rohen Wochenzeilen der Anzeigen (so, wie sie gespeichert sind).
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 3) return NextResponse.json({ error: "q fehlt oder ist kürzer als 3 Zeichen" }, { status: 400 });
  const limit = Math.min(25, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 10));
  const arts = await prisma.article.findMany({
    where: { OR: [{ nameRaw: { contains: q } }, { setCode: { contains: q } }, { ebayItemId: q }, { id: q }] },
    orderBy: { nameRaw: "asc" },
    take: limit,
    select: { id: true, nameRaw: true, setCode: true, stock: true, active: true, hidden: true, currentVk: true, currentEk: true, ebayItemId: true, billbeeId: true, ebayActive: true, ebayEndedAt: true, delistMarkedAt: true },
  });
  const mitDetail = arts.length <= 5;
  const artikel = await Promise.all(
    arts.map(async (art) => {
      const a = { ...art, ebayStatus: angebotStatus(art).status, vorgemerkt: angebotStatus(art).vorgemerkt };
      if (!mitDetail) return a;
      const [adsVerlauf, wochenZeilen] = await Promise.all([
        loadArtikelVerlauf(prisma, a.id).catch(() => null),
        prisma.adWeekRow.findMany({ where: { articleId: a.id }, orderBy: { week: { weekStart: "desc" } }, take: 20, include: { week: { select: { weekStart: true } } } }),
      ]);
      return { ...a, adsVerlauf, wochenZeilen };
    }),
  );
  return NextResponse.json({ q, anzahl: arts.length, artikel });
}
