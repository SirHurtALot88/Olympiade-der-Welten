import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeZusammengefuehrt } from "@/lib/orders/zusammengefuehrt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reine Lese-Route: Bestellungen, die Billbee nicht mehr liefert (dort zusammengefasst) und die LEC deshalb aus den Bestellseiten genommen hat. */
export async function GET() {
  const liste = await ladeZusammengefuehrt(prisma);
  return NextResponse.json({ anzahl: liste.length, bestellungen: [...liste].reverse() });
}
