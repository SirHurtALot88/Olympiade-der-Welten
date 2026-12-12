import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { loadAdsPage } from "@/lib/ads/load";
import { RATE_MAX, RATE_MIN } from "@/lib/ads/step";
import { dayKey } from "@/lib/orders/days";
import { regelwerkAktiv, uebernehmeRunde } from "@/lib/ads/regelwerkLoad";
import { applyProposals, setHandRate, undoLastProposalBatch } from "@/lib/ads/rates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * { action: "runde" } übernimmt die Montags-Runde des Regelwerks „Traffic gegen Ersparnis“ (`runde-JJJJ-MM-TT`, ab 14.12.2026, nur montags), ab dann auch „apply".
 * { action: "apply" } übernimmt alle Vorschläge der Schritt-Regel (neu gerechnet, nicht vom Browser übernommen),
 * { action: "hand", articleId, rate } setzt einen Satz von Hand (2 bis 15 %), { action: "undo" } nimmt die letzte Übernahme zurück.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const action = b?.action;
  // Ab dem Start des Regelwerks löst die Montags-Runde die alte Schritt-Regel ab („apply“ und „runde“ meinen dasselbe).
  if (action === "runde" || (action === "apply" && regelwerkAktiv(dayKey(new Date().toISOString())))) {
    const res = await uebernehmeRunde(prisma);
    if (!res.ok) return NextResponse.json({ error: res.fehler }, { status: res.status });
    revalidatePath("/anzeigen");
    revalidatePath("/anzeigen/wochen");
    return NextResponse.json({ ok: true, count: res.count, batch: res.batch });
  }
  if (action === "apply") {
    const page = await loadAdsPage(prisma);
    const changes = page.rows.filter((r) => (r.action === "+1" || r.action === "-1") && r.newRate !== r.rate).map((r) => ({ articleId: r.articleId, newRate: r.newRate, reason: r.reason }));
    const res = await applyProposals(prisma, changes);
    revalidatePath("/anzeigen");
    return NextResponse.json({ ok: true, count: res.count });
  }
  if (action === "hand") {
    const articleId = typeof b?.articleId === "string" ? b.articleId : "";
    const rate = typeof b?.rate === "number" ? b.rate : Number(String(b?.rate ?? "").replace(",", "."));
    if (!articleId) return NextResponse.json({ error: "Artikel fehlt." }, { status: 400 });
    if (!Number.isFinite(rate) || rate < RATE_MIN || rate > RATE_MAX) return NextResponse.json({ error: `Der Satz muss zwischen ${RATE_MIN} und ${RATE_MAX} % liegen.` }, { status: 400 });
    const exists = await prisma.article.findUnique({ where: { id: articleId }, select: { id: true } });
    if (!exists) return NextResponse.json({ error: "Artikel nicht gefunden." }, { status: 404 });
    const saved = await setHandRate(prisma, articleId, rate);
    revalidatePath("/anzeigen");
    return NextResponse.json({ ok: true, rate: saved });
  }
  if (action === "undo") {
    const res = await undoLastProposalBatch(prisma);
    if (!res) return NextResponse.json({ error: "Es gibt keine Übernahme zum Zurücknehmen." }, { status: 404 });
    revalidatePath("/anzeigen");
    return NextResponse.json({ ok: true, count: res.count });
  }
  return NextResponse.json({ error: "action: apply, runde, hand oder undo" }, { status: 400 });
}
