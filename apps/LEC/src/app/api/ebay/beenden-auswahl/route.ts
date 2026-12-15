import { NextResponse, type NextRequest } from "next/server";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { beendeEbayAngebot, type BeendenErgebnis } from "@/lib/ebay/beenden";
import { pruefeBeendenAuswahl } from "@/lib/ebay/beendenAuswahl";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * `{ articleIds, bestaetigt: true }`: beendet bei eBay genau diese Artikel (Chris 15.12.2026: er kreuzt auf Papier an, der Agent beendet nach
 * seinem Okay gesammelt). Je Artikel erst zum Auslisten markieren (nur wenn noch nicht markiert), dann beenden. Höchstens 40 je Aufruf.
 * `{ articleIds, vorschau: true }` ändert nichts und zeigt je Artikel Name, eBay-Nummer, ob schon beendet und ob markiert.
 * In LEC wird nichts gelöscht: der Artikel bleibt mit Beendet-Datum erhalten.
 */
export async function POST(req: NextRequest) {
  const p = pruefeBeendenAuswahl(await req.json().catch(() => null));
  if (!p.ok) return NextResponse.json({ error: "bad_request", message: p.message }, { status: 400 });

  if (p.vorschau) {
    const arts = await prisma.article.findMany({ where: { id: { in: p.ids } }, select: { id: true, nameRaw: true, ebayItemId: true, ebayEndedAt: true, delistMarkedAt: true } });
    const byId = new Map(arts.map((a) => [a.id, a]));
    const eintraege = p.ids.map((id) => {
      const a = byId.get(id);
      return a
        ? { articleId: id, name: a.nameRaw, ebayItemId: a.ebayItemId, schonBeendet: a.ebayEndedAt != null, markiert: a.delistMarkedAt != null }
        : { articleId: id, name: null, ebayItemId: null, schonBeendet: false, markiert: false, gefunden: false };
    });
    return NextResponse.json({ ok: true, vorschau: true, eintraege });
  }

  const ergebnisse: BeendenErgebnis[] = [];
  for (const id of p.ids) {
    // Markieren wie der Drawer-Knopf (article-delist): nur wenn noch nicht markiert, bestehende Markierung bleibt.
    await prisma.article.updateMany({ where: { id, delistMarkedAt: null }, data: { delistMarkedAt: new Date() } });
    ergebnisse.push(await beendeEbayAngebot(prisma, id));
  }
  for (const pfad of ["/", "/sortiment", "/heute", "/sortiment/ladenhueter"]) revalidatePath(pfad);
  const zaehl = (s: string) => ergebnisse.filter((x) => x.status === s).length;
  return NextResponse.json({
    ok: true,
    beendet: zaehl("beendet"),
    schonBeendet: zaehl("schon_beendet"),
    fehler: ergebnisse.filter((x) => x.status === "fehler").map((x) => ({ articleId: x.articleId, itemId: x.itemId, meldung: x.meldung })),
    uebersprungen: zaehl("uebersprungen"),
    ergebnisse,
  });
}
