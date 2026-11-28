import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { getWebhookState, publicBaseUrl, registerBillbeeWebhook } from "@/lib/billbee/webhook";
import { BillbeeNotConfigured } from "@/lib/billbee/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stand des Webhooks (ohne Token). */
export async function GET() {
  const s = await getWebhookState(prisma);
  return NextResponse.json({ registered: !!s?.registeredAt, registeredAt: s?.registeredAt ?? null, filters: s?.filters ?? [] });
}

/** Meldet den Webhook bei Billbee an (ersetzt unsere alten Eintraege). Login-geschuetzt. */
export async function POST(req: NextRequest) {
  const base = publicBaseUrl(req.headers);
  if (!base) return NextResponse.json({ error: "no_public_url", message: "Die öffentliche Adresse (https) ist nicht erkennbar. LEC_PUBLIC_URL setzen." }, { status: 400 });
  try {
    const r = await registerBillbeeWebhook(prisma, base);
    return NextResponse.json({ ok: true, filter: r.filter, removedOld: r.removedOld });
  } catch (e) {
    if (e instanceof BillbeeNotConfigured) return NextResponse.json({ error: "not_configured", message: e.message }, { status: 400 });
    return NextResponse.json({ error: "register_failed", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
