import type { PrismaClient } from "@prisma/client";
import { adFeePerUnit, dbBeforeAds } from "../ads/economics";
import { currentRate, loadRateHistory, setTestRates } from "../ads/rates";
import { loadArticleAggregatesCached } from "../dashboard/sortimentCache";
import { shopVolumeFromAggregates } from "../dashboard/viewModel";
import { dayKey } from "../orders/days";
import { evaluateTest, type TestEvaluation, type TestSale } from "./evaluate";
import { HONESTY_KIND, HONESTY_NAME, HONESTY_RATE_A, HONESTY_WEEKS, pickRenner, planHonesty } from "./honesty";

const DAY = 86_400_000;

export interface ExperimentView {
  id: string;
  name: string;
  kind: string;
  startedAt: Date;
  endsAt: Date;
  status: string;
  groupA: string[];
  groupB: string[];
  params: HonestyParams;
  result: TestEvaluation | null;
}

export interface HonestyParams {
  rateA: number;
  seed: number;
  startDay: string;
  /** Satz je Artikel vor dem Test (A wird danach dorthin zurückgesetzt, B bleibt). */
  prevRates: Record<string, number>;
}

function parseJson<T>(s: string | null, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s, (_k, v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) ? new Date(v) : v)) as T;
  } catch {
    return fallback;
  }
}

export async function listExperiments(prisma: PrismaClient, kind?: string): Promise<ExperimentView[]> {
  const rows = await prisma.experiment.findMany({ where: kind ? { kind } : undefined, orderBy: { startedAt: "desc" } });
  return rows.map((e) => ({
    id: e.id,
    name: e.name,
    kind: e.kind,
    startedAt: e.startedAt,
    endsAt: e.endsAt,
    status: e.status,
    groupA: parseJson<string[]>(e.groupA, []),
    groupB: parseJson<string[]>(e.groupB, []),
    params: parseJson<HonestyParams>(e.params, { rateA: HONESTY_RATE_A, seed: 0, startDay: "", prevRates: {} }),
    result: parseJson<TestEvaluation | null>(e.result, null),
  }));
}

/** Artikel-IDs aller laufenden Tests: die Schritt-Regel lässt sie in Ruhe. */
export async function articlesInRunningTests(prisma: PrismaClient): Promise<Set<string>> {
  const running = await prisma.experiment.findMany({ where: { status: "laufend" }, select: { groupA: true, groupB: true } });
  const out = new Set<string>();
  for (const e of running) for (const id of [...parseJson<string[]>(e.groupA, []), ...parseJson<string[]>(e.groupB, [])]) out.add(id);
  return out;
}

/** Startet die Ehrlichkeitsprobe: 50 Renner, Los, Gruppe A auf 2 %. Fehler, wenn schon einer läuft oder zu wenige Renner da sind. */
export async function startHonesty(prisma: PrismaClient, now: Date = new Date()): Promise<ExperimentView> {
  const running = await prisma.experiment.findFirst({ where: { kind: HONESTY_KIND, status: "laufend" } });
  if (running) throw new Error("Die Ehrlichkeitsprobe läuft schon.");
  const { aggregates } = await loadArticleAggregatesCached(prisma);
  const sales = await prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: new Date(now.getTime() - 90 * DAY) } }, _sum: { qty: true } });
  const sold = new Map(sales.map((s) => [s.articleId, s._sum.qty ?? 0]));
  const renner = pickRenner(
    aggregates.map((a) => ({ articleId: a.articleId, sold90: sold.get(a.articleId) ?? 0, stock: a.stock, offerActive: a.ebayActive === true && !!a.ebayItemId }))
  );
  if (renner.length < 10) throw new Error(`Zu wenige Renner mit aktivem Angebot und Bestand (${renner.length}).`);
  const startDay = dayKey(now.toISOString());
  const plan = planHonesty(renner, startDay);
  const history = await loadRateHistory(prisma);
  const prevRates: Record<string, number> = {};
  for (const id of renner) prevRates[id] = currentRate(history.get(id)).rate;
  const params: HonestyParams = { rateA: HONESTY_RATE_A, seed: plan.seed, startDay, prevRates };
  const created = await prisma.experiment.create({
    data: {
      name: HONESTY_NAME,
      kind: HONESTY_KIND,
      startedAt: now,
      endsAt: new Date(now.getTime() + HONESTY_WEEKS * 7 * DAY),
      status: "laufend",
      groupA: JSON.stringify(plan.a),
      groupB: JSON.stringify(plan.b),
      params: JSON.stringify(params),
    },
  });
  await setTestRates(prisma, plan.a.map((id) => ({ articleId: id, newRate: HONESTY_RATE_A, reason: `${HONESTY_NAME}: Gruppe A auf ${HONESTY_RATE_A} %` })), now);
  return (await listExperiments(prisma, HONESTY_KIND)).find((e) => e.id === created.id) as ExperimentView;
}

/** Wertet einen Test bis `now` (höchstens bis zum Ende) aus: DB nach Anzeigengebühr, Satz je Verkauf nach Datum (A im Test: Testsatz, sonst der Satz vor dem Test). */
export async function evaluateExperiment(prisma: PrismaClient, e: ExperimentView, now: Date = new Date()): Promise<TestEvaluation> {
  const to = new Date(Math.min(now.getTime(), e.endsAt.getTime()));
  const len = to.getTime() - e.startedAt.getTime();
  const { allAggregates, costSettings } = await loadArticleAggregatesCached(prisma, { includeHidden: true });
  const shop = shopVolumeFromAggregates(allAggregates, costSettings);
  const info = new Map(allAggregates.map((a) => [a.articleId, a]));
  const ids = [...e.groupA, ...e.groupB];
  const rows = await prisma.sale.findMany({
    where: { articleId: { in: ids }, soldAt: { gte: new Date(e.startedAt.getTime() - Math.max(len, DAY)), lt: to } },
    select: { articleId: true, soldAt: true, qty: true, unitPrice: true },
  });
  const sales: TestSale[] = rows;
  const inA = new Set(e.groupA);
  const dbPerSale = (s: TestSale): number => {
    const a = info.get(s.articleId);
    const ref = a?.windows["365"] ?? a?.windows.all;
    const ek = a ? (a.currentEk && a.currentEk > 0 ? a.currentEk : ref && ref.qty > 0 ? ref.ek / ref.qty : null) : null;
    const d = dbBeforeAds({ ek, vk: s.unitPrice, packQty: a?.packQty ?? 1, shop }, costSettings);
    if (!d) return 0;
    const testRates = (e.params as HonestyParams & { testRates?: Record<string, number> }).testRates;
    const rateA = testRates?.[s.articleId] ?? e.params.rateA;
    const rate = inA.has(s.articleId) && s.soldAt >= e.startedAt ? rateA : (e.params.prevRates[s.articleId] ?? 9);
    // R4: Die Anzeigengebühr ist Satz × Verkaufspreis brutto (wie eBay und rateOrder), nicht × Nettopreis.
    return s.qty * (d.db - adFeePerUnit(rate, s.unitPrice));
  };
  return evaluateTest(sales, e.groupA, e.groupB, e.startedAt, to, (s) => dbPerSale(s));
}

/** Beendet einen Test: Gruppe A zurück auf den Satz davor, Auswertung speichern. */
export async function endExperiment(prisma: PrismaClient, id: string, now: Date = new Date()): Promise<ExperimentView> {
  const e = (await listExperiments(prisma)).find((x) => x.id === id);
  if (!e) throw new Error("Test nicht gefunden.");
  if (e.status !== "laufend") throw new Error("Der Test ist schon beendet.");
  const result = await evaluateExperiment(prisma, e, now);
  await setTestRates(prisma, e.groupA.map((a) => ({ articleId: a, newRate: e.params.prevRates[a] ?? 9, reason: `${e.name} beendet: zurück auf den Satz davor` })), now);
  await prisma.experiment.update({ where: { id }, data: { status: "beendet", result: JSON.stringify(result), endsAt: now < e.endsAt ? now : e.endsAt } });
  return (await listExperiments(prisma)).find((x) => x.id === id) as ExperimentView;
}
