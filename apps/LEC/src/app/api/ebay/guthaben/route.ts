import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { aktualisiereGuthaben, guthabenFaellig, ladeGuthabenStand } from "@/lib/ebay/finances";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** eBay-Guthaben für die Kachel: liefert den gespeicherten Stand sofort und holt im Hintergrund neu, wenn er älter als 30 Minuten ist. */
export async function GET() {
  const stand = await ladeGuthabenStand(prisma);
  const laedt = guthabenFaellig(stand, new Date());
  if (laedt) void aktualisiereGuthaben(prisma).catch(() => undefined);
  return NextResponse.json({ ...stand, laedt });
}

/** „Jetzt aktualisieren“: holt sofort neu (login-geschützt wie alle Routen). */
export async function POST() {
  return NextResponse.json(await aktualisiereGuthaben(prisma, { erzwingen: true }));
}
