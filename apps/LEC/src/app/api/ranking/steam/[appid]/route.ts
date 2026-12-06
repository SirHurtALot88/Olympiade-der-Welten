import { NextResponse, type NextRequest } from "next/server";
import { steamDaten } from "@/lib/ranking/steam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Game Ranking: Steam-Daten eines Spiels (Reviews, Preis, Release, Metacritic, Tags), hinter dem LEC-Login. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ appid: string }> }) {
  const { appid } = await params;
  try {
    return NextResponse.json({ steam: await steamDaten(Number(appid)) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
