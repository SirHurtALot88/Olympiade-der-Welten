import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { BillbeeClient } from "@/lib/billbee/client";
import { loadBillbeeConfig } from "@/lib/billbee/credentials";
import { loadApiTestResults, runB1, runB2, runB3, saveApiTestRun } from "@/lib/billbee/apiTests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Letzte Ergebnisse der Billbee-Prüfläufe B1 und B2. */
export async function GET() {
  return NextResponse.json({ results: await loadApiTestResults(prisma) });
}

/** Prüflauf starten: `{ id: "B1" }` und `{ id: "B3" }` (nur lesen) oder `{ id: "B2" }` (schreibt nur am Testartikel LEC-Test). */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { id?: unknown };
  const id = body.id === "B1" || body.id === "B2" || body.id === "B3" ? body.id : null;
  if (!id) return NextResponse.json({ error: "invalid", message: "Unbekannter Prüflauf." }, { status: 400 });
  const { config } = await loadBillbeeConfig(prisma);
  if (!config) return NextResponse.json({ error: "not_configured", message: "Billbee ist in LEC nicht eingerichtet (Einstellungen)." }, { status: 409 });
  const client = new BillbeeClient(config, { maxRetries: 1 });
  const run = id === "B1" ? await runB1(client) : id === "B2" ? await runB2(client) : await runB3(client);
  return NextResponse.json({ results: await saveApiTestRun(prisma, run) });
}
