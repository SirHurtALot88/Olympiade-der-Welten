import { NextResponse } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { syncBillbeeOrdersCompact } from "@/lib/billbee/ordersSync";
import { BillbeeNotConfigured } from "@/lib/billbee/sync";
import { notifyNewOrders } from "@/lib/orders/notify";
import { getSyncStatus, runTracked } from "@/lib/syncStatus";
import { steuerTakt } from "@/lib/tax/steuerTakt";
import { syncEbayOrders } from "@/lib/ebay/orders";
import { refreshPurchaseSheetNow } from "@/lib/orders/purchaseSheet";
import { dayKey } from "@/lib/orders/days";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json(getSyncStatus("orders"));
}

/** Kompakter Bestellabruf (nur die neuesten Bestellungen) auf Knopfdruck. Login-geschuetzt wie alle Routen. */
export async function POST() {
  // Zuerst direkt aus eBay; ein Fehler dort (z. B. nicht verbunden) hält den Billbee-Abruf nicht auf.
  await runTracked("ebay-orders", () => syncEbayOrders(prisma), (r) => `${r.geholt} von eBay geholt${r.neu.length ? `, ${r.neu.length} neu` : ""}`).catch((e: unknown) => console.error("[ebay-orders]", e));
  // Einkauf aus der Dropbox-Tabelle (Spalte „EK Cardmarket“) gleich mit auffrischen; Fehler dort halten den Bestellabruf nicht auf.
  const einkauf = await refreshPurchaseSheetNow(prisma, dayKey(new Date().toISOString()).slice(0, 7)).catch(() => ({ linked: true, purchase: null as number | null }));
  try {
    const report = await runTracked(
      "orders",
      async () => {
        const r = await syncBillbeeOrdersCompact(prisma);
        await notifyNewOrders(prisma);
        await steuerTakt(prisma).catch((e: unknown) => console.error("[steuer] Steuerart fehlgeschlagen:", e));
        return r;
      },
      (r) => (r.newRefs.length > 0 ? `${r.newRefs.length} neue Bestellung${r.newRefs.length === 1 ? "" : "en"}` : "keine neue Bestellung")
    );
    if (report === null) return NextResponse.json({ error: "running", message: "Läuft bereits." }, { status: 409 });
    for (const p of ["/", "/bestellungen", "/sortiment"]) revalidatePath(p);
    return NextResponse.json({ ok: true, report, einkauf });
  } catch (e) {
    if (e instanceof BillbeeNotConfigured) return NextResponse.json({ error: "not_configured", message: e.message }, { status: 400 });
    return NextResponse.json({ error: "sync_failed", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
