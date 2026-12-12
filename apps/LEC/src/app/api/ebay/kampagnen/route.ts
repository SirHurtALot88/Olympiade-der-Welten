import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeAlleZiele } from "@/lib/ads/anzeigenAutomatik";
import { ladeUeberblick } from "@/lib/ebay/anzeigenSetzen";
import { pruefeKampagnen } from "@/lib/ebay/kampagnen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Kampagnen-Prüfung (nur lesend bei eBay): Art der Kampagnen, ob Sätze je Angebot ohne Umbau gehen, und der Überblick, wie viele Angebote in welcher Kampagne stecken. */
export async function POST() {
  try {
    const result = await pruefeKampagnen(prisma);
    const ueberblick = await ladeAlleZiele(prisma)
      .then((z) => ladeUeberblick(prisma, z.map((x) => x.listingId)))
      .catch(() => null);
    return NextResponse.json({ ok: true, result, ueberblick });
  } catch (e) {
    return NextResponse.json({ error: "kampagnen_failed", message: e instanceof Error ? e.message : "Prüfung fehlgeschlagen." }, { status: 502 });
  }
}
