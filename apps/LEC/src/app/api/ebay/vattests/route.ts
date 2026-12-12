import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { isItemId, loadVatTestResults, runS1, runS2, saveVatTestRun } from "@/lib/ebay/vatTest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Letzte Ergebnisse der Steuer-Prüfläufe S1 und S2. */
export async function GET() {
  return NextResponse.json({ results: await loadVatTestResults(prisma) });
}

/** `{ id: "S1" | "S2", itemId }`: S1 liest nur, S2 setzt die Steuer an genau diesem Angebot auf 19 % und sofort zurück. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { id?: unknown; itemId?: unknown };
  const id = body.id === "S1" || body.id === "S2" ? body.id : null;
  const itemId = String(body.itemId ?? "").trim();
  if (!id || !isItemId(itemId)) return NextResponse.json({ error: "invalid", message: "Unbekannter Prüflauf oder keine gültige eBay-Artikelnummer." }, { status: 400 });
  const run = id === "S1" ? await runS1(prisma, itemId) : await runS2(prisma, itemId);
  return NextResponse.json({ results: await saveVatTestRun(prisma, run) });
}
