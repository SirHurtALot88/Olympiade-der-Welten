import { NextResponse, type NextRequest } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { loadAdsPage } from "@/lib/ads/load";
import { HAND_RATE_MAX, RATE_MIN } from "@/lib/ads/step";
import { dayKey } from "@/lib/orders/days";
import { regelwerkAktiv, uebernehmeRunde } from "@/lib/ads/regelwerkLoad";
import { applyProposals, setHandRate, undoLastProposalBatch } from "@/lib/ads/rates";
import { uebernehmeStartsaetze } from "@/lib/ads/startsaetze";
import { ladeKampagnenStand } from "@/lib/ebay/anzeigenSetzen";
import { getAccessToken } from "@/lib/ebay/oauth";

/** listingId → Satz der Anzeige bei eBay (nur lesen). */
async function ladeAlteSaetze(): Promise<Map<string, number | null>> {
  const token = await getAccessToken(prisma);
  const stand = await ladeKampagnenStand(token);
  const out = new Map<string, number | null>();
  for (const [id, liste] of stand.karte) out.set(id, liste.find((e) => e.satz !== null)?.satz ?? null);
  return out;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * { action: "runde" } übernimmt die Montags-Runde des Regelwerks „Traffic gegen Ersparnis“ (`runde-JJJJ-MM-TT`, ab 14.12.2026, nur montags), ab dann auch „apply".
 * { action: "apply" } übernimmt alle Vorschläge der Schritt-Regel (neu gerechnet, nicht vom Browser übernommen),
 * { action: "hand", articleId, rate } setzt einen Satz von Hand (2 bis 20 %), { action: "undo" } nimmt die letzte Übernahme zurück.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const action = b?.action;
  // Ab dem Start des Regelwerks löst die Montags-Runde die alte Schritt-Regel ab („apply“ und „runde“ meinen dasselbe).
  if (action === "runde" || (action === "apply" && regelwerkAktiv(dayKey(new Date().toISOString())))) {
    // { vorziehen: true }: Runde an einem Nicht-Montag übernehmen (Charge mit heutigem Tag); die nächste Montagsrunde wartet dann die Frist ab.
    const res = await uebernehmeRunde(prisma, new Date(), { vorziehen: b?.vorziehen === true });
    if (!res.ok) return NextResponse.json({ error: res.fehler }, { status: res.status });
    revalidatePath("/anzeigen");
    revalidatePath("/anzeigen/wochen");
    return NextResponse.json({ ok: true, count: res.count, batch: res.batch });
  }
  // Startsätze (Chris 12.12.2026): einmalig je Artikel ohne Verlauf ein Satz relativ zu den anderen; { trocken: true } zeigt nur den Plan, { ersetzen: true } plant die von heute neu.
  if (action === "startsaetze") {
    try {
      const alt = await ladeAlteSaetze();
      const trocken = b?.trocken === true;
      const res = await uebernehmeStartsaetze(prisma, alt, new Date(), { ersetzen: b?.ersetzen === true, trocken, tag: typeof b?.tag === "string" ? b.tag : undefined });
      if (!trocken) {
        revalidatePath("/anzeigen");
        revalidatePath("/anzeigen/wochen");
      }
      return NextResponse.json({ ok: true, trocken, ...res, plan: trocken ? res.plan : undefined });
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Startsätze fehlgeschlagen." }, { status: 502 });
    }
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
    if (!Number.isFinite(rate) || rate < RATE_MIN || rate > HAND_RATE_MAX) return NextResponse.json({ error: `Der Satz muss zwischen ${RATE_MIN} und ${HAND_RATE_MAX} % liegen.` }, { status: 400 });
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
  return NextResponse.json({ error: "action: apply, runde, startsaetze, hand oder undo" }, { status: 400 });
}
