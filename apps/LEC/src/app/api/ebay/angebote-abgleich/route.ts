import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { isEbayConnected } from "@/lib/ebay/adsSync";
import { ladeAbgleichStand, runAngeboteAbgleich } from "@/lib/ebay/angeboteAbgleich";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Stand des direkten eBay-Abgleichs (aktive Angebote, Preise, Nummern). */
export async function GET() {
  return NextResponse.json(await ladeAbgleichStand(prisma));
}

/**
 * „Jetzt abgleichen“: holt alle aktiven Angebote direkt bei eBay (GetMyeBaySelling, nur lesen) und schreibt Nummer, Preis, Aktionspreis
 * und Status an alle Artikel in LEC. Bei eBay wird nichts geändert, in LEC nichts gelöscht.
 */
export async function POST() {
  if (!(await isEbayConnected(prisma))) return NextResponse.json({ error: "not_connected", message: "LEC ist noch nicht mit eBay verbunden (Einstellungen, eBay-Schnittstelle)." }, { status: 409 });
  const r = await runAngeboteAbgleich(prisma);
  if (!r.ok) return NextResponse.json({ error: "failed", message: r.error, stand: r.stand }, { status: 502 });
  return NextResponse.json({ ok: true, stand: r.stand });
}
