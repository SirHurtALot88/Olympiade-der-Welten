import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeAbgleichStand, ladeBestandOhneAngebot } from "@/lib/ebay/angeboteAbgleich";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Nur lesend, für Agenten mit Token: aktive Artikel mit Bestand ohne laufendes eBay-Angebot (nach dem letzten Abgleich), dazu je Artikel laufende
 * Angebote OHNE Artikel mit demselben Set-Code im Titel (Kandidaten für vertauschte oder fehlende Nummern). Ändert nichts.
 */
export async function GET() {
  const [zeilen, stand] = await Promise.all([ladeBestandOhneAngebot(prisma), ladeAbgleichStand(prisma)]);
  const artikel = zeilen.map((z) => {
    const code = z.setCode?.toUpperCase() ?? null;
    const kandidaten = code ? stand.ohneArtikel.filter((o) => o.title.toUpperCase().includes(code)).map((o) => ({ itemId: o.itemId, title: o.title, price: o.price, quantity: o.quantity })) : [];
    return { id: z.id, name: z.name, setCode: z.setCode, bestand: z.bestand, ebayItemId: z.ebayItemId, ebayEndedAt: z.ebayEndedAt, ausgeblendet: z.ausgeblendet, auslistenVorgemerkt: z.auslistenVorgemerkt, kandidaten };
  });
  return NextResponse.json({ stand: stand.lastOkAt, anzahl: artikel.length, mitKandidat: artikel.filter((a) => a.kandidaten.length > 0).length, angeboteOhneArtikel: stand.ohneArtikel.length, artikel });
}
