import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadKontrollliste } from "@/lib/tax/orderTax";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Nur lesen: die Kontrollliste „Steuerart der Bestellungen“ der letzten 14 Tage (wie auf /steuer), auch für den Agenten-Lesezugang. */
export async function GET() {
  return NextResponse.json({ kontrolle: await loadKontrollliste(prisma) });
}
