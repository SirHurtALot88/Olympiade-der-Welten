import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { adsSyncRunningSince, isEbayConnected, startAdsSyncInBackground } from "@/lib/ebay/adsSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * „Jetzt abrufen“: startet den Abruf der Anzeigenzahlen (letzte 14 Tage) im Hintergrund und antwortet sofort (202).
 * Der eBay-Bericht braucht oft mehrere Minuten; die Einstellungsseite fragt den Stand über /api/ebay/status ab. Nur lesend bei eBay.
 */
export async function POST() {
  if (!(await isEbayConnected(prisma))) return NextResponse.json({ error: "not_connected", message: "LEC ist noch nicht mit eBay verbunden (Einstellungen, eBay-Schnittstelle)." }, { status: 409 });
  const started = startAdsSyncInBackground(prisma);
  return NextResponse.json({ ok: true, started, runningSince: adsSyncRunningSince() }, { status: 202 });
}
