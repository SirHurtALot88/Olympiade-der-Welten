import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadGefragtNamen } from "@/lib/reorder/gefragtLoad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Eingefügte Namensliste (eine Karte je Zeile, deutsch oder englisch) auswerten. Login-geschützt, schreibt nichts. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.slice(0, 20_000).split(/\r?\n/).slice(0, 300).join("\n") : "";
  if (!text.trim()) return NextResponse.json({ zeilen: [], nichtGefunden: [] });
  return NextResponse.json(await loadGefragtNamen(prisma, text));
}
