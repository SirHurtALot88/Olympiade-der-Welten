import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getVapidKeys } from "@/lib/push/vapid";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Oeffentlicher Schluessel fuer die Anmeldung des Browsers (der private bleibt auf dem Server). */
export async function GET() {
  const { publicKey } = await getVapidKeys(prisma);
  return NextResponse.json({ publicKey });
}
