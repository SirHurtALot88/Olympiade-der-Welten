import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { agentTokenStatus, erzeugeAgentToken, widerrufeAgentToken } from "@/lib/agent/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Verwaltung des Agenten-Tokens (nur mit Login; die Middleware lässt hier nie ein Agent-Token durch).
 * GET = Status, POST = neues Token erzeugen (Klartext nur in dieser Antwort), DELETE = widerrufen.
 */
export async function GET() {
  return NextResponse.json(await agentTokenStatus(prisma), { headers: { "Cache-Control": "no-store" } });
}

export async function POST() {
  const { token, createdAt } = await erzeugeAgentToken(prisma);
  return NextResponse.json({ token, seit: createdAt }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE() {
  await widerrufeAgentToken(prisma);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
