import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { eigenSchreiben, filmDetails, liste, note } from "@/lib/ranking/filmeEigen";
import { filmeStarten } from "@/lib/ranking/filme";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Game Ranking, Filme: neuen Titel (TMDB-Nummer aus der Suche) anlegen, optional gleich auf die Watchlist oder bewertet. Hinter dem LEC-Login. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { tmdb?: unknown; typ?: unknown; w?: unknown; wf?: unknown; chris?: unknown; ramona?: unknown } | null;
  const tmdb = Number(b?.tmdb);
  if (!b || !Number.isInteger(tmdb) || tmdb <= 0) return NextResponse.json({ error: "tmdb fehlt" }, { status: 400 });
  const aend: { chris?: number | null; ramona?: number | null; w?: 0 | 1; wf?: "chris" | "ramona" | "beide" } = {};
  for (const k of ["chris", "ramona"] as const) {
    if (!(k in b)) continue;
    const n = note(b[k]);
    if (n === undefined) return NextResponse.json({ error: `${k}: ganze Zahl 1 bis 10` }, { status: 400 });
    aend[k] = n;
  }
  if (b.w !== undefined) {
    aend.w = b.w ? 1 : 0;
    const l = liste(b.wf ?? "beide");
    if (aend.w && l) aend.wf = l;
  }
  try {
    const d = await filmDetails(tmdb, b.typ === "s" ? "s" : "f");
    const doc = await eigenSchreiben(prisma, d.id, aend, d);
    if (doc.w) filmeStarten(prisma);
    return NextResponse.json({ ok: true, film: doc });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
