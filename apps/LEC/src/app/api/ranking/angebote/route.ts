import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { angeboteFuerSeite, dealsAnstossen } from "@/lib/ranking/widget";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking: Top-Angebote aus Wishlist und Hype-Spielen (Seite „Angebote“). Hinter dem LEC-Login.
 * GET: alles aus dem Preis-Zwischenspeicher. POST: Preise jetzt neu holen (höchstens alle 30 Minuten, dauert ein paar Minuten).
 */
export async function GET() {
  return NextResponse.json(await angeboteFuerSeite(prisma));
}

export async function POST() {
  return NextResponse.json({ status: await dealsAnstossen(prisma) });
}
