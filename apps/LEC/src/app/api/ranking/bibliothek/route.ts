import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { bibliothekAnstossen, bibPfad, type BibWer } from "@/lib/ranking/bibliothek";
import { getDoc } from "@/lib/ranking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const werVon = (req: NextRequest): BibWer => (req.nextUrl.searchParams.get("wer") === "ramona" ? "ramona" : "chris");

/**
 * Game Ranking: Steam-Bibliotheken (cache/bibliothek für Chris, cache/bibliothek-ramona für Ramona, nachts vom Server geholt).
 * GET  ?wer=chris|ramona → { stand, status, anzahl, s: [[appid, Minuten, zuletzt]] } ohne Namen, damit die Antwort klein bleibt.
 * POST ?wer=chris|ramona → Hintergrundlauf anstoßen (höchstens alle 30 Minuten), antwortet sofort.
 */
export async function GET(req: NextRequest) {
  const d = await getDoc(prisma, bibPfad(werVon(req)));
  if (!d) return NextResponse.json({ stand: null, status: "noch-nie", anzahl: 0, s: [] });
  const jetzt = Math.floor(Date.now() / 1000);
  const l = Array.isArray(d.data.spiele) ? (d.data.spiele as unknown[]) : [];
  return NextResponse.json({
    stand: d.data.stand ?? null,
    status: d.data.status ?? "fehler",
    fehler: d.data.fehler ?? null,
    anzahl: d.data.anzahl ?? l.length,
    // Namen nur für kürzlich Gespielte (Frage „Wie war's?“ auf der Seite), sonst bleibt die Antwort klein
    s: l
      .map((e) => (Array.isArray(e) ? (Number(e[3]) > jetzt - 45 * 86400 ? [e[0], e[2], e[3], String(e[1] ?? "")] : [e[0], e[2], e[3]]) : null))
      .filter(Boolean),
  });
}

export async function POST(req: NextRequest) {
  return NextResponse.json({ ergebnis: await bibliothekAnstossen(prisma, new Date(), werVon(req)) });
}
