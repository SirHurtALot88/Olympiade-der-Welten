import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { setVatModeAuto } from "@/lib/tax/orderTax";
import { setEbayVatAuto } from "@/lib/tax/ebayVat";
import { steuerTakt } from "@/lib/tax/steuerTakt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Steuerart der Bestellungen (ab 01.01.2027): `{ auto: boolean }` schaltet das Schreiben nach Billbee an oder aus (Notschalter),
 * `{ ebayAuto: boolean }` dasselbe für die Steuer am eBay-Angebot, `{ jetzt: true }` startet einen Lauf sofort.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { auto?: unknown; ebayAuto?: unknown; jetzt?: unknown } | null;
  if (b && typeof b.auto === "boolean") await setVatModeAuto(prisma, b.auto);
  if (b && typeof b.ebayAuto === "boolean") await setEbayVatAuto(prisma, b.ebayAuto);
  const run = b?.jetzt === true ? await steuerTakt(prisma) : null;
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true, run });
}
