import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { angebotStatus } from "@/lib/ebay/angebotStatus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Suche über die App (Review 18.12.2026, Nr. 8): Artikel nach Name oder Set-Code, Bestellungen nach Nummer oder Kartenname. Nur lesen; Seiten sucht die Leiste selbst. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ artikel: [], bestellungen: [] });
  const woerter = q.split(/\s+/).filter(Boolean).slice(0, 5);

  const [artikel, bestellungen] = await Promise.all([
    prisma.article.findMany({
      where: { isCard: true, AND: woerter.map((w) => ({ OR: [{ nameRaw: { contains: w } }, { setCode: { contains: w } }] })) },
      select: { id: true, nameRaw: true, setCode: true, rarity: true, stock: true, active: true, hidden: true, ebayActive: true, ebayEndedAt: true, delistMarkedAt: true },
      orderBy: [{ active: "desc" }, { stock: "desc" }, { nameRaw: "asc" }],
      take: 8,
    }),
    prisma.shopOrder.findMany({
      where: {
        excluded: false,
        OR: [{ ref: { contains: q } }, { AND: woerter.map((w) => ({ items: { some: { title: { contains: w } } } })) }],
      },
      select: { id: true, ref: true, placedAt: true, items: { select: { title: true, qty: true }, take: 3 } },
      orderBy: { placedAt: "desc" },
      take: 6,
    }),
  ]);

  return NextResponse.json({
    artikel: artikel.map((a) => ({ id: a.id, name: a.nameRaw, setCode: a.setCode, rarity: a.rarity, stock: a.stock, aktiv: a.active && !a.hidden, ebayActive: a.ebayActive, ebayEndedAt: a.ebayEndedAt?.toISOString() ?? null, delistMarkedAt: a.delistMarkedAt?.toISOString() ?? null, ebayStatus: angebotStatus(a).status, vorgemerkt: angebotStatus(a).vorgemerkt })),
    bestellungen: bestellungen.map((b) => ({ id: b.id, ref: b.ref, am: b.placedAt.toISOString(), titel: b.items.map((i) => i.title).join(" · ") })),
  });
}
