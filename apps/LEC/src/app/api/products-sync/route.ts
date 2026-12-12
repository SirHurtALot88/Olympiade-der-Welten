import { NextResponse } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { syncBillbeeProducts } from "@/lib/billbee/productsSync";
import { BillbeeNotConfigured } from "@/lib/billbee/sync";
import { getSyncStatus, runTracked } from "@/lib/syncStatus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  return NextResponse.json(getSyncStatus("products"));
}

/** Nur den Artikelstamm aus Billbee neu laden (Bestand, VK, EK, Grenzen). Login-geschuetzt. */
export async function POST() {
  try {
    const report = await runTracked("products", () => syncBillbeeProducts(prisma), (r) => `${r.products} Artikel`);
    if (report === null) return NextResponse.json({ error: "running", message: "Läuft bereits." }, { status: 409 });
    for (const p of ["/", "/sortiment", "/bestellungen"]) revalidatePath(p);
    return NextResponse.json({ ok: true, report });
  } catch (e) {
    if (e instanceof BillbeeNotConfigured) return NextResponse.json({ error: "not_configured", message: e.message }, { status: 400 });
    return NextResponse.json({ error: "sync_failed", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
