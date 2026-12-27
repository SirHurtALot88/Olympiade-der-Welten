import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { holeTransaktionen } from "@/lib/ebay/finances";
import { ladeOderErzeugeSchluessel } from "@/lib/ebay/signatur";
import { getAccessToken } from "@/lib/ebay/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Nur lesend: eBay-Transaktionen (Finances-API) je Bestellung für einen Zeitraum, `bis` ausschließlich.
 * GET /api/ebay/transaktionen?von=2026-12-01&bis=2026-12-21. Summen je Bestellung, damit eBay-Umsatz und LEC abgeglichen werden können.
 */
export async function GET(req: NextRequest) {
  const von = req.nextUrl.searchParams.get("von") ?? "";
  const bis = req.nextUrl.searchParams.get("bis") ?? "";
  if (!DATUM.test(von) || !DATUM.test(bis) || bis <= von) {
    return NextResponse.json({ error: "von und bis im Format JJJJ-MM-TT, bis nach von" }, { status: 400 });
  }
  try {
    const token = await getAccessToken(prisma);
    const signer = await ladeOderErzeugeSchluessel(prisma);
    // Diagnose: die Varianten nacheinander, die erste, die antwortet, gilt.
    const versuche: string[] = [];
    let liste: Awaited<ReturnType<typeof holeTransaktionen>> | null = null;
    let variante: string | null = null;
    for (const v of ["pfadUndQuery", "pfadMitQuery", "ohneQuery"] as const) {
      try {
        liste = await holeTransaktionen(token, von, bis, fetch, signer, v);
        variante = v;
        break;
      } catch (e) {
        versuche.push(`${v}: ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`);
      }
    }
    if (!liste) return NextResponse.json({ error: "alle Signatur-Varianten abgelehnt", versuche }, { status: 502 });
    const bestellungen = new Map<string, { orderId: string; umsatz: number; gebuehr: number; typen: Record<string, number> }>();
    const sonstige: Record<string, { anzahl: number; betrag: number; gebuehr: number }> = {};
    for (const t of liste) {
      const typ = t.typ ?? "unbekannt";
      if (t.orderId) {
        const b = bestellungen.get(t.orderId) ?? { orderId: t.orderId, umsatz: 0, gebuehr: 0, typen: {} };
        b.gebuehr += t.gebuehr;
        if (typ === "SALE") b.umsatz += t.betrag;
        b.typen[typ] = (b.typen[typ] ?? 0) + t.betrag;
        bestellungen.set(t.orderId, b);
      } else {
        const s = sonstige[typ] ?? { anzahl: 0, betrag: 0, gebuehr: 0 };
        s.anzahl += 1;
        s.betrag += t.betrag;
        s.gebuehr += t.gebuehr;
        sonstige[typ] = s;
      }
    }
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const liste2 = [...bestellungen.values()].map((b) => ({ ...b, umsatz: r2(b.umsatz), gebuehr: r2(b.gebuehr) })).sort((a, b) => a.orderId.localeCompare(b.orderId));
    return NextResponse.json({ von, bis, variante, versuche, transaktionen: liste.length, bestellungen: liste2, ohneBestellung: sonstige, stand: new Date().toISOString() });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
