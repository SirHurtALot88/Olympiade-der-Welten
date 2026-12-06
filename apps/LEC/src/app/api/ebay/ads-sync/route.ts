import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { isEbayConnected, runAdsSync } from "@/lib/ebay/adsSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Der Bericht bei eBay braucht oft eine Minute oder mehr.
export const maxDuration = 400;

/** „Jetzt abrufen“: Anzeigenzahlen der letzten 14 Tage über die eBay-Schnittstelle holen und als Schnappschuss speichern. Nur lesend bei eBay. */
export async function POST() {
  if (!(await isEbayConnected(prisma))) return NextResponse.json({ error: "not_connected", message: "LEC ist noch nicht mit eBay verbunden (Einstellungen, eBay-Schnittstelle)." }, { status: 409 });
  const res = await runAdsSync(prisma);
  if (res.ok) revalidatePath("/anzeigen");
  return NextResponse.json(res.ok ? { ok: true, state: res.state } : { error: "sync_failed", message: res.error, state: res.state }, { status: res.ok ? 200 : 422 });
}
