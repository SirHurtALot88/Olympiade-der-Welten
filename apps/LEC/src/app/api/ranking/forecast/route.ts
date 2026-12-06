import { NextResponse, type NextRequest } from "next/server";
import { forecast } from "@/lib/ranking/forecast";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking: Game Forecast (neue und kommende Steam-Spiele) plus öffentliche Steam-Wunschliste.
 * GET ?steam=<Profil-URL oder ID>&neu=1 (neu = Zwischenspeicher umgehen). Hinter dem LEC-Login.
 */
export async function GET(req: NextRequest) {
  const steam = (req.nextUrl.searchParams.get("steam") ?? "").slice(0, 200);
  const neu = req.nextUrl.searchParams.get("neu") === "1";
  try {
    return NextResponse.json(await forecast(steam, neu));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Steam nicht erreichbar" }, { status: 502 });
  }
}
