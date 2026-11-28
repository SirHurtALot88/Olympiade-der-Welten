import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { syncBillbeeOrdersCompact } from "@/lib/billbee/ordersSync";
import { BillbeeNotConfigured } from "@/lib/billbee/sync";
import { notifyNewOrders } from "@/lib/orders/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Kompakter Bestellabruf (nur die neuesten Bestellungen) auf Knopfdruck. Login-geschuetzt wie alle Routen. */
export async function POST() {
  try {
    const report = await syncBillbeeOrdersCompact(prisma);
    await notifyNewOrders(prisma);
    for (const p of ["/", "/bestellungen", "/sortiment"]) revalidatePath(p);
    return NextResponse.json({ ok: true, report });
  } catch (e) {
    if (e instanceof BillbeeNotConfigured) return NextResponse.json({ error: "not_configured", message: e.message }, { status: 400 });
    return NextResponse.json({ error: "sync_failed", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
