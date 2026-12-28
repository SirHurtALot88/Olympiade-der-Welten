import { NextResponse, type NextRequest } from "next/server";
import { filmSuche } from "@/lib/ranking/filmeEigen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Game Ranking, Filme: Titelsuche bei TMDB (?q=…), hinter dem LEC-Login. */
export async function GET(req: NextRequest) {
  try {
    return NextResponse.json({ treffer: await filmSuche(req.nextUrl.searchParams.get("q") ?? "") });
  } catch (e) {
    return NextResponse.json({ treffer: [], error: (e as Error).message }, { status: 502 });
  }
}
