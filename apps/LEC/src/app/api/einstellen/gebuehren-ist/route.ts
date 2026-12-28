import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { holeNichtVerkaufsgebuehren } from "@/lib/ebay/finances";
import { ladeOderErzeugeSchluessel } from "@/lib/ebay/signatur";
import { getAccessToken } from "@/lib/ebay/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/** Nur lesend: tatsächlich gebuchte Nicht-Verkaufsgebühren (Einstellgebühr, Anzeigen) mit Angebotsnummer. `?von=&bis=` (bis ausschließlich), optional `&itemId=`. */
export async function GET(req: NextRequest) {
  const von = req.nextUrl.searchParams.get("von") ?? "";
  const bis = req.nextUrl.searchParams.get("bis") ?? "";
  const itemId = req.nextUrl.searchParams.get("itemId");
  if (!DATUM.test(von) || !DATUM.test(bis) || bis <= von) return NextResponse.json({ error: "von und bis im Format JJJJ-MM-TT" }, { status: 400 });
  try {
    const token = await getAccessToken(prisma);
    const signer = await ladeOderErzeugeSchluessel(prisma);
    let liste = null as Awaited<ReturnType<typeof holeNichtVerkaufsgebuehren>> | null;
    const versuche: string[] = [];
    for (const v of ["ohneQuery", "pfadMitQuery", "pfadUndQuery"] as const) {
      try {
        liste = await holeNichtVerkaufsgebuehren(token, von, bis, fetch, signer, v);
        break;
      } catch (e) {
        versuche.push(`${v}: ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`);
      }
    }
    if (!liste) return NextResponse.json({ error: "abgelehnt", versuche }, { status: 502 });
    const treffer = itemId ? liste.filter((t) => t.angebot === itemId) : liste;
    return NextResponse.json({ ok: true, anzahl: treffer.length, gebuehren: treffer });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
