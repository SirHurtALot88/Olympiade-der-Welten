import type { PrismaClient } from "@prisma/client";
import { packCountOf, matchSaleBySetCode } from "../billbee/map";
import { rarityFromTitle } from "../market/rarity";
import { campaignDays, summarizeCampaign, type CampaignReport, type CampaignRow } from "./campaign";
import { markEndedDone } from "./endedApply";
import { saveCampaignImportLog } from "./campaignImportLog";
import { setReportKind } from "./reportKind";
import { saveAdSnapshot } from "../ads/snapshot";

/** Ein Eintrag in den aufklappbaren Listen der Vorschau. */
export interface PlanItem {
  itemId: string;
  title: string;
  /** Zusatz je Liste: Aktionspreis, zugeordneter Artikel. */
  detail?: string;
}

/** So viele Titel je Liste (Vorschau und Antwort); die Zahl davor ist immer vollständig. */
export const PLAN_LIST_CAP = 50;

export interface CampaignPlan {
  /** Berichtszeitraum (ISO) und Länge in Tagen (Start und Ende zählen mit), null wenn unlesbar. */
  periodStart: string | null;
  periodEnd: string | null;
  days: number | null;
  total: number;
  matched: number;
  unmatched: number;
  /** Aktive Angebote im Bericht (nur diese werden getrackt). */
  activeRows: number;
  /** Neu als beendet erkannt (laut Status "Beendet/Entfernt") und ausgeblendet. */
  ended: number;
  /** Waren als beendet markiert, stehen aber wieder als "Aktiv" im Bericht. */
  relisted: number;
  /** Über Set-Code und Pack-Menge neu zugeordnet (neue eBay-Artikelnummer gesetzt). */
  assigned: number;
  /** Zeilen mit Aktionspreis (Berichtspreis unter dem VK am Berichtsende). */
  sale: number;
  /** Nicht zugeordnete AKTIVE Angebote (Anzahl) und ihre ersten Titel (höchstens 50). */
  unmatchedActive: number;
  unmatchedTitles: string[];
  /** Gemessener Anzeigensatz als Bruch (Σ Gebühren ÷ (Anzeigenumsatz + organische Stück × Preis)), null ohne Umsatz. */
  measuredAdRate: number | null;
  adFees: number;
  adRevenue: number;
  organicSold: number;
  /** Ein zu kleiner Bericht erkennt nichts als beendet. */
  enough: boolean;
  lists: { active: PlanItem[]; ended: PlanItem[]; relisted: PlanItem[]; assigned: PlanItem[]; unmatched: PlanItem[]; sale: PlanItem[] };
}

/** Ergebnis des Übernehmens: der Plan, wie er geschrieben wurde. */
export type CampaignApplyResult = CampaignPlan;

/** Mindestzahl Zeilen, damit ein Bericht als vollständig genug für die Beendet-Erkennung gilt. */
export const CAMPAIGN_MIN_ROWS = 100;

interface ArticleLite {
  id: string;
  ebayItemId: string | null;
  ebayEndedAt: Date | null;
  hidden: boolean;
  currentVk: number | null;
  setCode: string | null;
  nameRaw: string;
}

interface Assignment {
  articleId: string;
  itemId: string;
  prevItemId: string | null;
  prevEndedAt: Date | null;
  unhide: boolean;
}

interface Work {
  plan: CampaignPlan;
  at: Date;
  from: Date | null;
  /** Je Berichtszeile die zugeordneten Artikel. */
  matches: { row: CampaignRow; articles: ArticleLite[] }[];
  sale: Map<string, number | null>;
  endedIds: string[];
  relistedIds: string[];
  activeIds: Set<string>;
  inactiveIds: Set<string>;
  seenIds: Set<string>;
  assignments: Assignment[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
const push = (list: PlanItem[], item: PlanItem) => {
  if (list.length < PLAN_LIST_CAP) list.push(item);
};

/**
 * Rechnet aus, was der Kampagnenbericht ändern würde, ohne etwas zu schreiben (Vorschau, Review 02.12., T9). Zuordnung über die eBay-Artikelnummer
 * (Spalte oder Rückfall aus den Verkaufsberichten, wie im Sortiment); nicht zugeordnete AKTIVE Angebote werden über Set-Code, Seltenheit und
 * Pack-Menge einem Artikel ohne Treffer im Bericht zugeordnet, wenn genau ein Artikel passt (T3). Der Aktionspreis zählt nur, wenn der Berichtspreis unter dem
 * VK am Berichtsende liegt (T4): spätere Preisänderungen stehen in `PriceChange`.
 */
export async function planCampaignReport(prisma: PrismaClient, report: CampaignReport, now: Date = new Date()): Promise<Work> {
  const at = report.periodEnd ?? now;
  const itemSet = new Set(report.rows.map((r) => r.itemId));
  const all: ArticleLite[] = await prisma.article.findMany({ select: { id: true, ebayItemId: true, ebayEndedAt: true, hidden: true, currentVk: true, setCode: true, nameRaw: true } });
  // Rückfall-Nummer aus den Verkaufsberichten (neuester Bericht zuerst), nur für Artikel ohne eigene Nummer: dieselbe Regel wie im Sortiment.
  const facts = await prisma.ebayListingFact.findMany({ where: { articleId: { not: null } }, select: { articleId: true, ebayItemId: true }, orderBy: { reportTo: "desc" } });
  const factItem = new Map<string, string>();
  for (const f of facts) if (f.articleId && f.ebayItemId && !factItem.has(f.articleId)) factItem.set(f.articleId, f.ebayItemId);

  const byItem = new Map<string, ArticleLite[]>();
  const seenIds = new Set<string>();
  for (const a of all) {
    const item = a.ebayItemId ?? factItem.get(a.id) ?? null;
    if (!item || !itemSet.has(item)) continue;
    byItem.set(item, [...(byItem.get(item) ?? []), a]);
    seenIds.add(a.id);
  }

  // T3: nicht zugeordnete aktive Zeilen über Set-Code, Seltenheit und Pack-Menge einem Artikel zuordnen, der im Bericht sonst nicht vorkommt.
  const candidates = all.filter((a) => !seenIds.has(a.id) && a.setCode);
  const claims = new Map<string, CampaignRow[]>();
  for (const r of report.rows) {
    if (!r.active || byItem.has(r.itemId) || !r.title) continue;
    const id = matchSaleBySetCode(r.title, candidates, rarityFromTitle);
    const art = id ? candidates.find((c) => c.id === id) : null;
    // Pack-Menge muss stimmen: ein 3er-Pack-Angebot gehört nicht an die Einzelkarte (und umgekehrt).
    if (!art || packCountOf(art.nameRaw) !== packCountOf(r.title)) continue;
    claims.set(art.id, [...(claims.get(art.id) ?? []), r]);
  }
  const assignments: Assignment[] = [];
  const assignedItem = new Set<string>();
  for (const [articleId, rows] of claims) {
    if (rows.length !== 1) continue; // zwei Angebote für denselben Artikel: nicht raten
    const art = candidates.find((c) => c.id === articleId) as ArticleLite;
    byItem.set(rows[0].itemId, [art]);
    seenIds.add(art.id);
    assignedItem.add(rows[0].itemId);
    assignments.push({ articleId, itemId: rows[0].itemId, prevItemId: art.ebayItemId, prevEndedAt: art.ebayEndedAt, unhide: art.ebayEndedAt !== null && art.hidden });
  }

  // T4: VK am Berichtsende = Preis vor der ersten Änderung nach dem Berichtsende, sonst der heutige.
  const endOfReport = new Date(at.getTime() + 12 * 3_600_000);
  const later = await prisma.priceChange.findMany({ where: { at: { gt: endOfReport } }, orderBy: { at: "asc" }, select: { articleId: true, before: true } });
  const vkAtEndOverride = new Map<string, number>();
  for (const c of later) if (!vkAtEndOverride.has(c.articleId)) vkAtEndOverride.set(c.articleId, c.before);

  const enough = report.rows.length >= CAMPAIGN_MIN_ROWS;
  const lists: CampaignPlan["lists"] = { active: [], ended: [], relisted: [], assigned: [], unmatched: [], sale: [] };
  const sale = new Map<string, number | null>();
  const endedIds: string[] = [];
  const relistedIds: string[] = [];
  const activeIds = new Set<string>();
  const inactiveIds = new Set<string>();
  const matches: Work["matches"] = [];
  let matched = 0;
  let saleCount = 0;
  let unmatchedActive = 0;
  const unmatchedTitles: string[] = [];
  for (const r of report.rows) {
    const list = byItem.get(r.itemId);
    const item: PlanItem = { itemId: r.itemId, title: r.title || r.itemId };
    if (!list) {
      if (r.active) {
        unmatchedActive++;
        if (unmatchedTitles.length < PLAN_LIST_CAP) unmatchedTitles.push(item.title);
        push(lists.unmatched, item);
      }
      continue;
    }
    matched++;
    matches.push({ row: r, articles: list });
    if (r.active) push(lists.active, item);
    if (assignedItem.has(r.itemId)) push(lists.assigned, { ...item, detail: list[0].nameRaw });
    for (const a of list) {
      (r.active ? activeIds : inactiveIds).add(a.id);
      if (r.active) {
        const vk = vkAtEndOverride.get(a.id) ?? a.currentVk;
        const s = r.price != null && r.price > 0 && vk != null && vk > 0 && r.price < vk * 0.99 ? round2(r.price) : null;
        sale.set(a.id, s);
        if (s !== null) {
          saleCount++;
          push(lists.sale, { ...item, detail: `${eur(s)} statt ${eur(vk as number)}` });
        }
      }
      if (!enough) continue;
      if (!r.active && a.ebayEndedAt === null) {
        endedIds.push(a.id);
        push(lists.ended, item);
      }
      if (r.active && a.ebayEndedAt !== null) {
        relistedIds.push(a.id);
        push(lists.relisted, item);
      }
    }
  }

  const sum = summarizeCampaign(report);
  const plan: CampaignPlan = {
    periodStart: report.periodStart ? report.periodStart.toISOString() : null,
    periodEnd: report.periodEnd ? report.periodEnd.toISOString() : null,
    days: campaignDays(report),
    total: report.rows.length,
    matched,
    unmatched: report.rows.length - matched,
    activeRows: sum.activeRows,
    ended: endedIds.length,
    relisted: relistedIds.length,
    assigned: assignments.length,
    sale: saleCount,
    unmatchedActive,
    unmatchedTitles,
    measuredAdRate: sum.measuredAdRate,
    adFees: sum.adFees,
    adRevenue: sum.adRevenue,
    organicSold: sum.organicSold,
    enough,
    lists,
  };
  return { plan, at, from: report.periodStart, matches, sale, endedIds, relistedIds, activeIds, inactiveIds, seenIds, assignments };
}

/** Nur die Vorschau (nichts wird geschrieben). */
export async function previewCampaignReport(prisma: PrismaClient, report: CampaignReport, now: Date = new Date()): Promise<CampaignPlan> {
  return (await planCampaignReport(prisma, report, now)).plan;
}

/**
 * Schreibt den Kampagnenbericht an die Artikel: Aufrufe (Anzeigen- plus organische Klicks), Impressions, Verkäufe, die Anzeigenzahlen und die
 * organischen Zahlen getrennt, den Berichtszeitraum, und erkennt beendete Angebote EXAKT über den Status. Packs und andere Spiele stehen nicht im
 * Bericht und werden deshalb nicht als beendet behandelt (anders als beim Traffic-Bericht, wo Fehlen als Beendet galt). Der Import wird für
 * „Rückgängig“ protokolliert (campaignImportLog.ts).
 * `fromApi` (täglicher eBay-Abruf, 12.12.2026): kein Schnappschuss und kein Protokoll (sonst entstünde täglich ein 90-Tage-Bericht im Anzeigen-Verlauf
 * und der Rückgängig-Eintrag eines CSV-Imports ginge verloren); Artikelzahlen mit neuerem Stand (z. B. ein jüngerer CSV-Bericht) bleiben stehen.
 */
export async function applyCampaignReport(prisma: PrismaClient, report: CampaignReport, now: Date = new Date(), opts: { fromApi?: boolean } = {}): Promise<CampaignApplyResult> {
  const w = await planCampaignReport(prisma, report, now);
  const { at, from } = w;
  const ops = [];
  // Neu zugeordnete Angebote tragen die neue Artikelnummer ein; ein beendetes, ausgeblendetes Angebot ist mit der neuen Nummer wieder da.
  for (const a of w.assignments) {
    ops.push(prisma.article.update({ where: { id: a.articleId }, data: { ebayItemId: a.itemId, ...(a.unhide ? { hidden: false } : {}) } }));
  }
  for (const { row: r, articles } of w.matches) {
    // Nur aktive Angebote werden getrackt (Chris, 02.12.2026): von beendeten Angeboten zählt allein der Status, nicht ihre Zahlen.
    if (!r.active) continue;
    ops.push(
      prisma.article.updateMany({
        where: { id: { in: articles.map((a) => a.id) }, ...(opts.fromApi ? { OR: [{ trafficAt: null }, { trafficAt: { lte: at } }] } : {}) },
        data: {
          trafficViews: r.adClicks + r.organicClicks,
          trafficImpressions: r.adImpressions + r.organicImpressions,
          trafficSold: r.adSold + r.organicSold,
          trafficAt: at,
          trafficFrom: from,
          organicClicks: r.organicClicks,
          organicImpressions: r.organicImpressions,
          organicSold: r.organicSold,
          adImpressions: r.adImpressions,
          adClicks: r.adClicks,
          adSold: r.adSold,
          adRevenue: round2(r.adRevenue),
          adFees: round2(r.adFees),
        },
      })
    );
    for (const a of articles) ops.push(prisma.article.update({ where: { id: a.id }, data: { ebaySalePrice: w.sale.get(a.id) ?? null, ...(r.listedAt ? { ebayListedAt: r.listedAt } : {}) } }));
  }
  await prisma.$transaction(ops);
  // eBay ist die Wahrheit für „aktiv“: Aktiv im Bericht = true, beendet = false; Artikel, deren Nummer nicht (mehr) im Bericht steht, sind unbekannt (null).
  if (w.plan.enough) {
    await prisma.article.updateMany({ where: { ebayActive: { not: null }, id: { notIn: [...w.seenIds] } }, data: { ebayActive: null } });
    if (w.activeIds.size > 0) await prisma.article.updateMany({ where: { id: { in: [...w.activeIds] } }, data: { ebayActive: true } });
    if (w.inactiveIds.size > 0) await prisma.article.updateMany({ where: { id: { in: [...w.inactiveIds] } }, data: { ebayActive: false } });
  }
  const newlyHidden: string[] = [];
  if (w.endedIds.length > 0) {
    const toHide = await prisma.article.findMany({ where: { id: { in: w.endedIds }, hidden: false }, select: { id: true } });
    newlyHidden.push(...toHide.map((a) => a.id));
    await prisma.article.updateMany({ where: { id: { in: w.endedIds } }, data: { ebayEndedAt: now } });
    await prisma.article.updateMany({ where: { id: { in: w.endedIds }, hidden: false }, data: { hidden: true } });
  }
  if (w.relistedIds.length > 0) await prisma.article.updateMany({ where: { id: { in: w.relistedIds } }, data: { ebayEndedAt: null } });
  await setReportKind(prisma, "kampagne");
  await markEndedDone(prisma, at, `Kampagnenbericht: ${w.endedIds.length} beendet, ${w.relistedIds.length} wieder gelistet`);
  // Schnappschuss je Bericht (Anzeigen, P4): Grundlage für ROAS-Verlauf und Schritt-Regel; Rücknahme des Imports entfernt ihn mit.
  if (opts.fromApi) return w.plan;
  const adReportId = await saveAdSnapshot(prisma, report, new Map(w.matches.map((m) => [m.row.itemId, m.articles[0].id])), now);
  await saveCampaignImportLog(prisma, {
    appliedAt: now.toISOString(),
    periodStart: w.plan.periodStart,
    periodEnd: w.plan.periodEnd,
    days: w.plan.days,
    endedIds: w.endedIds,
    hiddenIds: newlyHidden,
    assigned: w.assignments.map((a) => ({ id: a.articleId, itemId: a.itemId, prevItemId: a.prevItemId, prevEndedAt: a.prevEndedAt ? a.prevEndedAt.toISOString() : null, unhide: a.unhide })),
    measuredAdRate: w.plan.measuredAdRate,
    ended: w.plan.ended,
    relisted: w.plan.relisted,
    adReportId,
    undone: false,
  });
  return w.plan;
}
