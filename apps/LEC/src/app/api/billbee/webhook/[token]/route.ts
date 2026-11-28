import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { verifyWebhookToken } from "@/lib/billbee/webhook";
import { triggerOrderSync } from "@/lib/billbee/webhookRun";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Empfaenger fuer Billbee-Webhooks (ohne Login, dafuer mit Token im Pfad). GET = Echo-Pruefung beim Anlegen des Webhooks:
 * Billbee schickt ?echo=<Wert> und erwartet den Wert zurueck. POST = neue Bestellung: antwortet sofort und holt die Bestellung im Hintergrund.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await verifyWebhookToken(prisma, token))) return new NextResponse(null, { status: 404 });
  const echo = req.nextUrl.searchParams.get("echo") ?? "";
  return new NextResponse(echo, { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export async function POST(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!(await verifyWebhookToken(prisma, token))) return new NextResponse(null, { status: 404 });
  triggerOrderSync(prisma);
  return NextResponse.json({ ok: true });
}
