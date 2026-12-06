import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { erzeugeWidgetSchluessel, widerrufeWidgetSchluessel, widgetSchluesselStatus } from "@/lib/widget/schluessel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Verwaltung des Widget-Schlüssels (hinter dem Login, NICHT öffentlich; bewusst nicht unter /api/widget, weil die Middleware dort jeden Unterpfad freigibt).
 * GET = Status, POST = neuen Schlüssel erzeugen (Klartext nur in dieser Antwort), DELETE = widerrufen.
 */
export async function GET() {
  return NextResponse.json(await widgetSchluesselStatus(prisma), { headers: { "Cache-Control": "no-store" } });
}

export async function POST() {
  const { schluessel, createdAt } = await erzeugeWidgetSchluessel(prisma);
  return NextResponse.json({ schluessel, seit: createdAt }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE() {
  await widerrufeWidgetSchluessel(prisma);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
