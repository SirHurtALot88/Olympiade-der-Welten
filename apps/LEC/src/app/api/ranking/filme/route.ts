import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { bilderErstholung, filmeAnstossen, filmeFuerSeite } from "@/lib/ranking/filme";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking, Reiter „Filme“: Streaming (Netflix, Prime, RTL+ in Deutschland) und Rotten Tomatoes je offenem Watchlist-Titel,
 * aus dem Zwischenspeicher. Hinter dem LEC-Login. POST holt neu (höchstens alle 6 Stunden).
 */
export async function GET() {
  void bilderErstholung(prisma).catch(() => undefined);
  return NextResponse.json(await filmeFuerSeite(prisma));
}

export async function POST() {
  return NextResponse.json({ status: await filmeAnstossen(prisma) });
}
