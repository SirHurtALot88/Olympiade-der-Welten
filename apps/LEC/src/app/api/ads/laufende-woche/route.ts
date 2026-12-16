import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { loadArtikelVerlauf } from "@/lib/ads/vergleichLoad";
import { runLaufendeWoche } from "@/lib/ads/weekSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Laufende Woche eines Artikels beim Öffnen des Anzeigen-Verlaufs frisch holen (höchstens alle 60 Minuten, nur lesend bei eBay) und den Verlauf zurückgeben. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { articleId?: unknown };
  const articleId = typeof body.articleId === "string" ? body.articleId : "";
  if (!articleId) return NextResponse.json({ error: "articleId fehlt" }, { status: 400 });
  await runLaufendeWoche(prisma, fetch, new Date(), undefined, 60);
  return NextResponse.json({ adsVerlauf: await loadArtikelVerlauf(prisma, articleId).catch(() => null) });
}
