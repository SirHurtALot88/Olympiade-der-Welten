import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadStand } from "@/lib/dashboard/stand";
import { getVersion } from "@/lib/version";
import { webhookAutoAnmelden } from "@/lib/billbee/webhookAuto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Datenstand fuer die Stand-Zeile in der Seitenleiste (login-geschuetzt wie alle Routen). Meldet nebenbei den Billbee-Webhook an, falls er fehlt. */
export async function GET(req: NextRequest) {
  void webhookAutoAnmelden(prisma, req.headers).catch(() => undefined);
  return NextResponse.json({ ...(await loadStand(prisma)), version: getVersion() });
}
