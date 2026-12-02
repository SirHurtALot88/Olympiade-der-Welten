import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { parseTrafficReport } from "@/lib/traffic/parse";
import { detectEnded } from "@/lib/traffic/ended";
import { applyEnded, markEndedDone } from "@/lib/traffic/endedApply";
import { isCampaignReport, parseCampaignReport } from "@/lib/traffic/campaign";
import { applyCampaignReport } from "@/lib/traffic/campaignApply";
import { setReportKind } from "@/lib/traffic/reportKind";

export const dynamic = "force-dynamic";

/** Stand des letzten Imports (fuer die Einstellungen). */
export async function GET() {
  const latest = await prisma.article.aggregate({ _max: { trafficAt: true }, _count: { trafficAt: true } });
  return NextResponse.json({ at: latest._max.trafficAt?.toISOString() ?? null, articles: latest._count.trafficAt });
}

/** Nimmt den Inhalt der eBay-Traffic-CSV als Text und schreibt Aufrufe/Verkäufe an die Artikel (Zuordnung über die eBay-Artikelnummer). */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > 20_000_000) return NextResponse.json({ error: "zu gross" }, { status: 413 });
  // Kampagnenbericht je Angebot (Seller Hub, Marketing, Kampagnen): Status, Aufrufe, Impressions, Verkäufe und Anzeigenkosten (Chris, 02.12.2026).
  if (isCampaignReport(text)) {
    const camp = parseCampaignReport(text);
    if (camp.rows.length === 0) return NextResponse.json({ error: "Keine Angebote im Kampagnenbericht gefunden." }, { status: 400 });
    const res = await applyCampaignReport(prisma, camp);
    return NextResponse.json({ format: "kampagne", ...res, at: (camp.periodEnd ?? new Date()).toISOString() });
  }
  const report = parseTrafficReport(text);
  if (report.rows.length === 0) return NextResponse.json({ error: "Keine Angebote in der Datei gefunden. Erwartet wird der eBay-Bericht „Listings Traffic Report“ als CSV." }, { status: 400 });
  const at = report.periodEnd ?? new Date();
  const articles = await prisma.article.findMany({ where: { ebayItemId: { in: report.rows.map((r) => r.itemId) } }, select: { id: true, ebayItemId: true } });
  const byItem = new Map<string, string[]>();
  for (const a of articles) if (a.ebayItemId) byItem.set(a.ebayItemId, [...(byItem.get(a.ebayItemId) ?? []), a.id]);
  const ops = [];
  let matched = 0;
  for (const r of report.rows) {
    const ids = byItem.get(r.itemId);
    if (!ids) continue;
    matched++;
    ops.push(prisma.article.updateMany({ where: { id: { in: ids } }, data: { trafficViews: r.views, trafficImpressions: r.impressions, trafficSold: r.sold, trafficAt: at } }));
  }
  await prisma.$transaction(ops);
  await setReportKind(prisma, "traffic");

  // Beendete Angebote: Artikelnummer in LEC, aber nicht im frischen Bericht (der Shop-Abruf scheitert mit HTTP 403). Sie werden ausgeblendet (Chris, 13.11. und 02.12.).
  const withItem = await prisma.article.findMany({ where: { ebayItemId: { not: null } }, select: { id: true, ebayItemId: true, createdAt: true, ebayEndedAt: true } });
  const detected = detectEnded(new Set(report.rows.map((r) => r.itemId)), withItem, at);
  await applyEnded(prisma, detected);
  await markEndedDone(prisma, at, `${detected.ended.length} beendet, ${detected.relisted.length} wieder gelistet${detected.skipped ? `; ${detected.skipped}` : ""}`);
  return NextResponse.json({ format: "traffic", total: report.rows.length, matched, unmatched: report.rows.length - matched, at: at.toISOString(), ended: detected.ended.length, relisted: detected.relisted.length, endedSkipped: detected.skipped });
}
