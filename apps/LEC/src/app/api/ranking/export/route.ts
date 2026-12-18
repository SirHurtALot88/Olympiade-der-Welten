import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { baueSicherung } from "@/lib/ranking/sicherung";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking (18.12.2026): komplette Sicherung aller Dokumente als JSON-Datei zum Herunterladen.
 * Steht wie alles hinter dem LEC-Login (Middleware). Nur Lesen.
 */
export async function GET() {
  const rows = await prisma.rankingDoc.findMany({ orderBy: { path: "asc" } });
  const sicherung = baueSicherung(rows);
  const tag = sicherung.erstelltAm.slice(0, 10);
  return new NextResponse(JSON.stringify(sicherung), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="game-ranking-sicherung-${tag}.json"`,
      "cache-control": "no-store",
    },
  });
}
