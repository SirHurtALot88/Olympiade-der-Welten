import { NextResponse, type NextRequest } from "next/server";
import { steamSuche } from "@/lib/ranking/steam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Game Ranking: Namensvorschläge aus der Steam-Store-Suche (?q=…), hinter dem LEC-Login. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  try {
    return NextResponse.json({ treffer: await steamSuche(q) });
  } catch (e) {
    return NextResponse.json({ treffer: [], error: (e as Error).message }, { status: 502 });
  }
}
