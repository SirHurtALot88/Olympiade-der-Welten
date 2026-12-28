import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { BIBLIOTHEK_PFAD, bibliothekAnstossen } from "@/lib/ranking/bibliothek";
import { getDoc } from "@/lib/ranking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking: Chris' Steam-Bibliothek (cache/bibliothek, nachts vom Server geholt).
 * GET  → { stand, status, anzahl, s: [[appid, Minuten, zuletzt]] } ohne Namen, damit die Antwort klein bleibt.
 * POST → Hintergrundlauf anstoßen (höchstens alle 30 Minuten), antwortet sofort.
 */
export async function GET() {
  const d = await getDoc(prisma, BIBLIOTHEK_PFAD);
  if (!d) return NextResponse.json({ stand: null, status: "noch-nie", anzahl: 0, s: [] });
  const l = Array.isArray(d.data.spiele) ? (d.data.spiele as unknown[]) : [];
  return NextResponse.json({
    stand: d.data.stand ?? null,
    status: d.data.status ?? "fehler",
    fehler: d.data.fehler ?? null,
    anzahl: d.data.anzahl ?? l.length,
    s: l.map((e) => (Array.isArray(e) ? [e[0], e[2], e[3]] : null)).filter(Boolean),
  });
}

export async function POST() {
  return NextResponse.json({ ergebnis: await bibliothekAnstossen(prisma) });
}
