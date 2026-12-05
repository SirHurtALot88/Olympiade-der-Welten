import { NextResponse, type NextRequest } from "next/server";
import { keyPreis } from "@/lib/ranking/keypreis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking: Key-Preise von KeyForSteam für ein Spiel. GET ?name=<Steam-Name>&voll=1
 * (voll = zusätzlich Produktseite lesen für Loaded, Steam, Instant Gaming). Hinter dem LEC-Login.
 */
export async function GET(req: NextRequest) {
  const name = (req.nextUrl.searchParams.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 150) return NextResponse.json({ error: "Name fehlt" }, { status: 400 });
  try {
    return NextResponse.json({ key: await keyPreis(name, req.nextUrl.searchParams.get("voll") === "1") });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "KeyForSteam nicht erreichbar" }, { status: 502 });
  }
}
