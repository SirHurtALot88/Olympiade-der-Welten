import type { PrismaClient } from "@prisma/client";
import { abverkaufMindestsatz } from "../ads/abverkaufMindestsatz";
import { currentRate, loadRateHistory, setTestRates } from "../ads/rates";
import { daysBetween } from "../ads/step";
import { addDays, weekRange } from "../ads/weeks";
import { loadArticleAggregatesCached } from "../dashboard/sortimentCache";
import { dayKey, startOfBerlinDay, weekStartKey } from "../orders/days";
import { articlesInRunningTests } from "./store";
import {
  NULL_SICHT_WOCHE,
  SICHTBARKEIT_KIND,
  SICHTBARKEIT_MIN_TAGE_EINGESTELLT,
  SICHTBARKEIT_NAME,
  SICHTBARKEIT_PREIS_MAX,
  planeSichtbarkeit,
  sichtWochen,
  summeSicht,
  werteSichtbarkeitAus,
  type SichtArm,
  type SichtAuswertung,
  type SichtKandidat,
  type SichtPlan,
  type SichtWoche,
  type ShopWoche,
} from "./sichtbarkeit";

const DAY = 86_400_000;

/** Gespeicherte Parameter des Tests (Tabelle `Experiment`, Feld `params`). */
export interface SichtParams {
  seed: number;
  startDay: string;
  arme: Record<SichtArm, string[]>;
  prevRates: Record<string, number>;
  testRates: Record<string, number>;
  vorherWochen: string[];
  testWochen: string[];
  plan: Pick<SichtPlan, "kandidaten" | "schwaechste" | "grenze" | "kosten" | "gruppen">;
  /** Vergleichsgruppe per Los und eingefroren (true) oder nur Referenz „nächste 25 %“, nicht eingefroren (false). */
  vergleichEingefroren?: boolean;
  /** Beim Beenden: Testgruppen zurück auf den alten Satz (true) oder Sätze behalten (false). */
  zurueck?: boolean;
}

/** Kandidaten (siehe `sichtbarkeit.ts`), nur Datenbank. */
export async function ladeSichtKandidaten(prisma: PrismaClient, now: Date = new Date()): Promise<SichtKandidat[]> {
  const heute = dayKey(now.toISOString());
  const [{ aggregates }, history, inTest, sales] = await Promise.all([
    loadArticleAggregatesCached(prisma),
    loadRateHistory(prisma),
    articlesInRunningTests(prisma),
    prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: new Date(now.getTime() - 90 * DAY) } }, _sum: { qty: true } }),
  ]);
  const sold90 = new Map(sales.map((s) => [s.articleId, s._sum.qty ?? 0]));
  const out: SichtKandidat[] = [];
  for (const a of aggregates) {
    if (a.ebayActive !== true || !a.ebayItemId) continue;
    const price = a.currentVk && a.currentVk > 0 ? a.currentVk : 0;
    if (price <= 0 || price > SICHTBARKEIT_PREIS_MAX + 1e-9) continue;
    if (!(a.stock > 0)) continue;
    if (abverkaufMindestsatz(a.articleId, heute) !== null) continue;
    if (inTest.has(a.articleId)) continue;
    if (a.listedDays === null || a.listedDays === undefined || a.listedDays < SICHTBARKEIT_MIN_TAGE_EINGESTELLT) continue;
    if (!a.trafficAt || a.organicSold === null || a.organicSold === undefined) continue;
    const days = a.trafficFrom ? Math.max(1, daysBetween(dayKey(a.trafficFrom.toISOString()), dayKey(a.trafficAt.toISOString())) + 1) : 90;
    out.push({
      articleId: a.articleId,
      name: a.nameRaw,
      price,
      stock: a.stock,
      rate: currentRate(history.get(a.articleId)).rate,
      sold: (a.organicSold ?? 0) + (a.adSold ?? 0),
      clicks: (a.organicClicks ?? 0) + (a.adClicks ?? 0),
      impressions: (a.organicImpressions ?? 0) + (a.adImpressions ?? 0),
      days,
      sold90: sold90.get(a.articleId) ?? 0,
    });
  }
  return out;
}

/** Vorschau: wer wäre heute dabei, Mehrkosten, Wochen. Schreibt nichts. */
export async function vorschauSichtbarkeit(prisma: PrismaClient, now: Date = new Date(), opts: { ohneVergleich?: boolean } = {}) {
  const startDay = dayKey(now.toISOString());
  const plan = planeSichtbarkeit(await ladeSichtKandidaten(prisma, now), startDay, opts);
  const w = sichtWochen(startDay, weekStartKey, addDays);
  return { startDay, plan, wochen: w };
}

export async function laufenderSichtTest(prisma: PrismaClient) {
  return prisma.experiment.findFirst({ where: { kind: SICHTBARKEIT_KIND, status: "laufend" } });
}

/**
 * Startet den Test: Gruppen festschreiben (alle drei sind ab jetzt für Montags-Runde und Vorschläge eingefroren), Testsätze als source „test“
 * eintragen. Die Übertragung zu eBay macht der Aufrufer (sofort) oder die nächtliche Automatik.
 */
export async function startSichtbarkeit(prisma: PrismaClient, now: Date = new Date(), opts: { ohneVergleich?: boolean } = {}): Promise<{ id: string; params: SichtParams; endsAt: Date }> {
  if (await laufenderSichtTest(prisma)) throw new Error("Der Sichtbarkeitstest läuft schon.");
  const { startDay, plan, wochen } = await vorschauSichtbarkeit(prisma, now, opts);
  if (plan.schwaechste < 30) throw new Error(`Zu wenige schwache Angebote für einen Test (${plan.schwaechste}).`);
  const params: SichtParams = {
    seed: plan.seed,
    startDay,
    arme: plan.arme,
    prevRates: plan.prevRates,
    testRates: plan.testRates,
    vorherWochen: wochen.vorher,
    testWochen: wochen.test,
    vergleichEingefroren: !opts.ohneVergleich,
    plan: { kandidaten: plan.kandidaten, schwaechste: plan.schwaechste, grenze: plan.grenze, kosten: plan.kosten, gruppen: plan.gruppen },
  };
  const endsAt = startOfBerlinDay(wochen.ende);
  const created = await prisma.experiment.create({
    data: {
      name: SICHTBARKEIT_NAME,
      kind: SICHTBARKEIT_KIND,
      startedAt: now,
      endsAt,
      status: "laufend",
      groupA: JSON.stringify([...plan.arme["17.5"], ...plan.arme["20"]]),
      // Ohne Vergleichsgruppe: die Referenz steht nur in params.arme.vergleich, nicht in groupB, damit die Montags-Runde sie weiter normal führt.
      groupB: JSON.stringify(opts.ohneVergleich ? [] : plan.arme.vergleich),
      params: JSON.stringify(params),
    },
  });
  await setTestRates(
    prisma,
    Object.entries(plan.testRates).map(([articleId, newRate]) => ({ articleId, newRate, reason: `${SICHTBARKEIT_NAME}: ${String(newRate).replace(".", ",")} % bis ${dayKey(endsAt.toISOString())}` })),
    now
  );
  return { id: created.id, params, endsAt };
}

function parseParams(s: string): SichtParams {
  return JSON.parse(s) as SichtParams;
}

/** Gesamt-ROAS des Shops je Woche ab dem ersten Vergleichsmontag (alle gespeicherten Wochen bis heute). */
export async function shopWochen(prisma: PrismaClient, abMontag: string): Promise<ShopWoche[]> {
  const weeks = await prisma.adWeek.findMany({ where: { weekStart: { gte: weekRange(abMontag).from } }, orderBy: { weekStart: "asc" } });
  return weeks.map((w) => ({
    montag: dayKey(w.weekStart.toISOString()),
    anzeigenUmsatz: Math.round(w.adRevenue * 100) / 100,
    gebuehr: Math.round(w.adFees * 100) / 100,
    roas: w.adFees > 0 ? Math.round((w.adRevenue / w.adFees) * 100) / 100 : null,
    verkauftAnzeige: w.adSold,
    verkauftOrganisch: w.organicSold,
    impressionen: w.adImpressions + w.organicImpressions,
    klicks: w.adClicks,
  }));
}

/** Auswertung nach Wochen (nur Datenbank). */
export async function auswertungSichtbarkeit(prisma: PrismaClient, p: SichtParams): Promise<SichtAuswertung> {
  const montage = [...p.vorherWochen, ...p.testWochen];
  const weeks = await prisma.adWeek.findMany({ where: { weekStart: { in: montage.map((m) => weekRange(m).from) } }, select: { id: true, weekStart: true } });
  const keyOf = new Map(weeks.map((w) => [w.id, dayKey(w.weekStart.toISOString())]));
  const ids = [...p.arme.vergleich, ...p.arme["17.5"], ...p.arme["20"]];
  const rows = weeks.length
    ? await prisma.adWeekRow.findMany({
        where: { weekId: { in: weeks.map((w) => w.id) }, articleId: { in: ids } },
        select: { weekId: true, articleId: true, adImpressions: true, organicImpressions: true, adClicks: true, adSold: true, organicSold: true, adRevenue: true, adFees: true },
      })
    : [];
  const karte = new Map<string, SichtWoche>();
  for (const r of rows) {
    const k = `${keyOf.get(r.weekId)}|${r.articleId}`;
    const w: SichtWoche = { adImpressions: r.adImpressions, organicImpressions: r.organicImpressions, adClicks: r.adClicks, adSold: r.adSold, organicSold: r.organicSold, adRevenue: r.adRevenue, adFees: r.adFees };
    karte.set(k, karte.has(k) ? summeSicht([karte.get(k)!, w]) : w);
  }
  const a = werteSichtbarkeitAus(p.arme, p.vorherWochen, p.testWochen, new Set(keyOf.values()), (m, id) => karte.get(`${m}|${id}`) ?? NULL_SICHT_WOCHE);
  return { ...a, shop: await shopWochen(prisma, p.vorherWochen[0]) };
}

/** Stand des laufenden (oder letzten) Tests mit Auswertung; null, wenn es keinen gibt. */
export async function standSichtbarkeit(prisma: PrismaClient) {
  const e = await prisma.experiment.findFirst({ where: { kind: SICHTBARKEIT_KIND }, orderBy: { startedAt: "desc" } });
  if (!e) return null;
  const params = parseParams(e.params);
  const auswertung = e.status === "beendet" && e.result ? (JSON.parse(e.result) as SichtAuswertung) : await auswertungSichtbarkeit(prisma, params);
  return { id: e.id, status: e.status, startedAt: e.startedAt, endsAt: e.endsAt, params, auswertung };
}

/** Beendet den Test: Auswertung speichern; `zurueck`: Testgruppen auf den Satz vor dem Test, sonst bleiben die Testsätze (Regeln greifen wieder). */
export async function beendeSichtbarkeit(prisma: PrismaClient, id: string, zurueck: boolean, now: Date = new Date()): Promise<string[]> {
  const e = await prisma.experiment.findUnique({ where: { id } });
  if (!e || e.kind !== SICHTBARKEIT_KIND) throw new Error("Sichtbarkeitstest nicht gefunden.");
  if (e.status !== "laufend") throw new Error("Der Test ist schon beendet.");
  const p = parseParams(e.params);
  const auswertung = await auswertungSichtbarkeit(prisma, p);
  const testIds = Object.keys(p.testRates);
  if (zurueck) {
    await setTestRates(prisma, testIds.map((a) => ({ articleId: a, newRate: p.prevRates[a] ?? 9, reason: `${SICHTBARKEIT_NAME} beendet: zurück auf den Satz davor` })), now);
  }
  await prisma.experiment.update({ where: { id }, data: { status: "beendet", result: JSON.stringify(auswertung), params: JSON.stringify({ ...p, zurueck }), endsAt: now < e.endsAt ? now : e.endsAt } });
  return zurueck ? testIds : [];
}
