import { NextResponse } from "next/server";
// Schreib-Route: der Sortiment-Speicher gilt danach als veraltet (eigene Änderung sofort sichtbar).
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { prisma } from "@/lib/db/client";
import { parseTrafficReport } from "@/lib/traffic/parse";
import { detectEnded } from "@/lib/traffic/ended";
import { applyEnded, markEndedDone } from "@/lib/traffic/endedApply";
import { CAMPAIGN_MIN_DAYS, campaignDays, campaignImplausible, isCampaignReport, parseCampaignReport, summarizeCampaign } from "@/lib/traffic/campaign";
import { applyCampaignReport, planCampaignReport, previewCampaignReport } from "@/lib/traffic/campaignApply";
import { loadCampaignImportLog, undoLastCampaignImport } from "@/lib/traffic/campaignImportLog";
import { saveAdSnapshot } from "@/lib/ads/snapshot";
import { setReportKind } from "@/lib/traffic/reportKind";
import { loadAdRate } from "@/lib/orders/ebayPromo";

export const dynamic = "force-dynamic";

/** Stand des letzten Imports (für die Einstellungen): jüngster Bericht, sein Zeitraum, das Protokoll des letzten Imports und der eingestellte Anzeigensatz. */
export async function GET() {
  const latest = (await prisma.article.aggregate({ _max: { trafficAt: true } }))._max.trafficAt ?? null;
  const [articles, first, log] = await Promise.all([
    latest ? prisma.article.count({ where: { trafficAt: latest } }) : Promise.resolve(0),
    latest ? prisma.article.findFirst({ where: { trafficAt: latest }, select: { trafficFrom: true } }) : Promise.resolve(null),
    loadCampaignImportLog(prisma),
  ]);
  const from = first?.trafficFrom ?? null;
  return NextResponse.json({
    at: latest?.toISOString() ?? null,
    from: from?.toISOString() ?? null,
    days: latest && from ? Math.round((latest.getTime() - from.getTime()) / 86_400_000) + 1 : null,
    articles,
    lastImport: log ? { appliedAt: log.appliedAt, undone: log.undone, ended: log.ended, relisted: log.relisted, hidden: log.hiddenIds.length, assigned: log.assigned.length, measuredAdRate: log.measuredAdRate } : null,
    adPercent: Math.round((await loadAdRate(prisma)) * 1000) / 10,
  });
}

/**
 * Nimmt den Inhalt der eBay-CSV als Text. `?step=preview` zeigt nur, was passieren würde (nichts wird geschrieben), `?step=apply` (Vorgabe) schreibt,
 * `?step=undo` nimmt den letzten Kampagnenbericht-Import zurück (Review 02.12., T9).
 * Kampagnenbericht unter 60 Tagen (Kurzbericht, Anzeigen-Test): nur Kennzahlen, es wird nichts geschrieben (T5).
 */
export async function POST(req: Request) {
  const step = new URL(req.url).searchParams.get("step") ?? "apply";
  if (step === "undo") {
    const res = await undoLastCampaignImport(prisma);
    if (!res) return NextResponse.json({ error: "Es gibt keinen Import zum Rückgängigmachen." }, { status: 404 });
    revalidatePath("/sortiment");
    revalidatePath("/anzeigen");
    return NextResponse.json({ ok: true, step, ...res });
  }
  if (step !== "preview" && step !== "apply") return NextResponse.json({ error: "step: preview, apply oder undo" }, { status: 400 });
  const text = await req.text();
  if (text.length > 20_000_000) return NextResponse.json({ error: "zu gross" }, { status: 413 });
  // Kampagnenbericht je Angebot (Seller Hub, Marketing, Kampagnen): Status, Aufrufe, Impressions, Verkäufe und Anzeigenkosten (Chris, 02.12.2026).
  if (isCampaignReport(text)) {
    const camp = parseCampaignReport(text);
    if (camp.rows.length === 0) return NextResponse.json({ error: "Keine Angebote im Kampagnenbericht gefunden." }, { status: 400 });
    const implausible = campaignImplausible(camp);
    if (implausible) return NextResponse.json({ error: implausible }, { status: 422 });
    const days = campaignDays(camp);
    if (days !== null && days < CAMPAIGN_MIN_DAYS) {
      // Kurzbericht: nur die Anzeigen-Auswertung, die Traffic-Zahlen aus dem langen Bericht bleiben. Der Schnappschuss (Anzeigen, ROAS-Verlauf) wird trotzdem
      // gespeichert: nach einer Satzänderung gibt es zuerst nur Kurzberichte.
      if (step === "apply") {
        const w = await planCampaignReport(prisma, camp);
        await saveAdSnapshot(prisma, camp, new Map(w.matches.map((m) => [m.row.itemId, m.articles[0].id])));
        revalidatePath("/anzeigen");
      }
      return NextResponse.json({
        format: "kampagne",
        step,
        short: true,
        message: `Kurzbericht (${days} Tage): nur Anzeigen-Auswertung. Die Traffic-Zahlen, Sterne und beendeten Angebote bleiben unverändert; dafür einen Bericht über mindestens ${CAMPAIGN_MIN_DAYS} Tage (am besten 90) einlesen.`,
        days,
        periodStart: camp.periodStart?.toISOString() ?? null,
        periodEnd: camp.periodEnd?.toISOString() ?? null,
        summary: summarizeCampaign(camp),
      });
    }
    if (step === "preview") return NextResponse.json({ format: "kampagne", step, ...(await previewCampaignReport(prisma, camp)) });
    const res = await applyCampaignReport(prisma, camp);
    revalidatePath("/sortiment");
    revalidatePath("/anzeigen");
    return NextResponse.json({ format: "kampagne", step, ...res, at: (camp.periodEnd ?? new Date()).toISOString() });
  }
  const report = parseTrafficReport(text);
  if (report.rows.length === 0) return NextResponse.json({ error: "Keine Angebote in der Datei gefunden. Erwartet wird der eBay-Bericht „Listings Traffic Report“ als CSV." }, { status: 400 });
  const at = report.periodEnd ?? new Date();
  const articles = await prisma.article.findMany({ where: { ebayItemId: { in: report.rows.map((r) => r.itemId) } }, select: { id: true, ebayItemId: true } });
  const byItem = new Map<string, string[]>();
  for (const a of articles) if (a.ebayItemId) byItem.set(a.ebayItemId, [...(byItem.get(a.ebayItemId) ?? []), a.id]);
  const matched = report.rows.filter((r) => byItem.has(r.itemId)).length;
  if (step === "preview") return NextResponse.json({ format: "traffic", step, total: report.rows.length, matched, unmatched: report.rows.length - matched, at: at.toISOString(), days: null });
  const ops = [];
  for (const r of report.rows) {
    const ids = byItem.get(r.itemId);
    if (!ids) continue;
    // Der ältere Bericht kennt weder Beginn noch organische Zahlen: gespeicherte Werte des Kampagnenberichts gehören nicht mehr zu diesen Zahlen.
    ops.push(prisma.article.updateMany({ where: { id: { in: ids } }, data: { trafficViews: r.views, trafficImpressions: r.impressions, trafficSold: r.sold, trafficAt: at, trafficFrom: null, organicClicks: null, organicImpressions: null, organicSold: null } }));
  }
  await prisma.$transaction(ops);
  await setReportKind(prisma, "traffic");

  // Beendete Angebote: Artikelnummer in LEC, aber nicht im frischen Bericht (der Shop-Abruf scheitert mit HTTP 403). Sie werden ausgeblendet (Chris, 13.11. und 02.12.).
  const withItem = await prisma.article.findMany({ where: { ebayItemId: { not: null } }, select: { id: true, ebayItemId: true, createdAt: true, ebayEndedAt: true } });
  const detected = detectEnded(new Set(report.rows.map((r) => r.itemId)), withItem, at);
  await applyEnded(prisma, detected);
  await markEndedDone(prisma, at, `${detected.ended.length} beendet, ${detected.relisted.length} wieder gelistet${detected.skipped ? `; ${detected.skipped}` : ""}`);
  revalidatePath("/sortiment");
  return NextResponse.json({ format: "traffic", step, total: report.rows.length, matched, unmatched: report.rows.length - matched, at: at.toISOString(), ended: detected.ended.length, relisted: detected.relisted.length, endedSkipped: detected.skipped });
}
