import { NextResponse } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { reconcileStockFromBillbee } from "@/lib/billbee/stockReconcile";
import { BillbeeNotConfigured } from "@/lib/billbee/sync";
import { getSyncStatus, runTracked } from "@/lib/syncStatus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  return NextResponse.json(getSyncStatus("bestand-abgleich"));
}

/** Voll-Abgleich der Bestände mit Billbee (Billbee ist die Wahrheit). `?dry=1` zeigt nur die Abweichungen. Login-geschuetzt wie alle Routen. */
export async function POST(req: Request) {
  const dryRun = new URL(req.url).searchParams.get("dry") === "1";
  try {
    const report = await runTracked("bestand-abgleich", () => reconcileStockFromBillbee(prisma, { dryRun }), (r) => `${r.corrected} von ${r.checked} Beständen ${dryRun ? "weichen ab" : "korrigiert"}`);
    if (report === null) return NextResponse.json({ error: "running", message: "Läuft bereits." }, { status: 409 });
    if (!dryRun) for (const p of ["/", "/sortiment", "/bestellungen"]) revalidatePath(p);
    return NextResponse.json({ ok: true, report });
  } catch (e) {
    if (e instanceof BillbeeNotConfigured) return NextResponse.json({ error: "not_configured", message: e.message }, { status: 400 });
    return NextResponse.json({ error: "sync_failed", message: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
