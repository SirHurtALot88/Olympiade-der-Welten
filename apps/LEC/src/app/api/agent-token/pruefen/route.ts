import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { agentTokenAusKopf, merkeAgentNutzung, pruefeAgentToken } from "@/lib/agent/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Wird nur von der Middleware aufgerufen (Edge-Laufzeit kann die Datenbank nicht lesen): prüft das Agent-Token gegen den Hash.
 * Antwortet nur ja/nein; ohne gültiges Token 401.
 */
export async function GET(req: NextRequest) {
  const token = agentTokenAusKopf(req.headers.get("authorization"));
  if (!token || !(await pruefeAgentToken(prisma, token))) {
    return NextResponse.json({ ok: false }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  await merkeAgentNutzung(prisma).catch(() => undefined);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
