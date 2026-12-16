import { NextResponse, type NextRequest } from "next/server";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { waehleAus } from "@/lib/dashboard/ladenhueterTage";
import { ladeLadenhueterTage } from "@/lib/dashboard/ladenhueterTageLoad";
import { beendeEbayAngebot, type BeendenErgebnis } from "@/lib/ebay/beenden";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_JE_AUFRUF = 40;

/**
 * `{ tage, erwartet }`: beendet bei eBay alle noch aktiven, zum Auslisten markierten Ladenhüter (mehr als `tage` Tage nicht verkauft).
 * Der Server rechnet die Auswahl selbst; `erwartet` ist die Zahl, die der Mensch in der Bestätigung gesehen hat. Stimmt sie nicht mehr,
 * wird nichts beendet. Höchstens 40 je Aufruf, der Rest folgt beim nächsten Klick.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { tage?: unknown; erwartet?: unknown } | null;
  const tage = typeof body?.tage === "number" && body.tage > 0 ? Math.floor(body.tage) : NaN;
  const erwartet = typeof body?.erwartet === "number" ? body.erwartet : NaN;
  if (!Number.isFinite(tage) || !Number.isFinite(erwartet)) return NextResponse.json({ error: "bad_request", message: "Tage und erwartete Anzahl fehlen." }, { status: 400 });
  const erg = await ladeLadenhueterTage(prisma);
  const ziel = waehleAus(erg.zeilen, tage, "alle", true).filter((r) => !r.beendet && r.ebayItemId);
  if (ziel.length !== erwartet) {
    return NextResponse.json({ error: "stale", message: `Die Auswahl hat sich geändert (jetzt ${ziel.length} statt ${erwartet}). Nichts beendet; bitte die Seite neu laden.` }, { status: 409 });
  }
  const ergebnisse: BeendenErgebnis[] = [];
  for (const r of ziel.slice(0, MAX_JE_AUFRUF)) ergebnisse.push(await beendeEbayAngebot(prisma, r.id));
  for (const p of ["/", "/sortiment", "/heute", "/sortiment/ladenhueter"]) revalidatePath(p);
  const zaehl = (s: string) => ergebnisse.filter((x) => x.status === s).length;
  return NextResponse.json({
    ok: true,
    beendet: zaehl("beendet"),
    schonBeendet: zaehl("schon_beendet"),
    fehler: ergebnisse.filter((x) => x.status === "fehler").map((x) => ({ articleId: x.articleId, itemId: x.itemId, meldung: x.meldung })),
    uebersprungen: zaehl("uebersprungen"),
    nochOffen: Math.max(0, ziel.length - ergebnisse.length),
  });
}
