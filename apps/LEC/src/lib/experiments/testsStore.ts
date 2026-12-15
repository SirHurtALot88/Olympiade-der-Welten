import type { PrismaClient } from "@prisma/client";
import { dbBeforeAds } from "../ads/economics";
import { loadArticleAggregates } from "../dashboard/queries";
import { loadSortimentCached } from "../dashboard/sortimentCache";
import { shopVolumeFromAggregates } from "../dashboard/viewModel";
import { dayKey } from "../orders/days";
import { loadOrderShipping } from "../orders/ebayPromo";
import { isTrackedForeign, type OrderShippingSettings } from "../orders/rating";
import { SMALL_PRICE_TEST, pickSmallPriceGroups } from "../pricing/smallPriceTest";
import type { TestEnde } from "../report/morning";
import { kandidatenOhneDeutsch } from "../traffic/angebotCheck";
import { evaluateTest, type TestEvaluation, type TestSale } from "./evaluate";
import { HONESTY_KIND } from "./honesty";
import { endExperiment, evaluateExperiment, listExperiments, type ExperimentView } from "./store";
import { seedFromText } from "./split";
import {
  KIND_NAME,
  KIND_WEEKS,
  isDay,
  naechsterStatus,
  neuePruefpunkte,
  planDeutsch,
  setzePruefpunkt,
  vergleichAuslandsporto,
  zeitraum,
  type PortoOrder,
  type PortoVergleich,
  type Pruefpunkt,
  type TestKind,
  type TestStatus,
} from "./tests";

const DAY = 86_400_000;

/** Ein Test für die Seite: Zeilen der Tabelle `Experiment`, Parameter je Typ als lose Felder. */
export interface TestView {
  id: string;
  name: string;
  kind: TestKind;
  status: TestStatus;
  startedAt: Date;
  endsAt: Date;
  groupA: string[];
  groupB: string[];
  params: Record<string, unknown>;
  /** Gespeicherte Auswertung eines beendeten Tests (Gruppen: `TestEvaluation`, Auslandsporto: `PortoVergleich`). */
  result: unknown;
}

function parseJson<T>(s: string | null, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s, (_k, v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) ? new Date(v) : v)) as T;
  } catch {
    return fallback;
  }
}

export async function listTests(prisma: PrismaClient): Promise<TestView[]> {
  const rows = await prisma.experiment.findMany({ orderBy: { startedAt: "desc" } });
  return rows.map((e) => ({
    id: e.id,
    name: e.name,
    kind: e.kind as TestKind,
    status: e.status as TestStatus,
    startedAt: e.startedAt,
    endsAt: e.endsAt,
    groupA: parseJson<string[]>(e.groupA, []),
    groupB: parseJson<string[]>(e.groupB, []),
    params: parseJson<Record<string, unknown>>(e.params, {}),
    result: parseJson<unknown>(e.result, null),
  }));
}

async function findTest(prisma: PrismaClient, id: string): Promise<TestView> {
  const t = (await listTests(prisma)).find((x) => x.id === id);
  if (!t) throw new Error("Test nicht gefunden.");
  return t;
}

/** Läuft oder wartet schon ein Test dieses Typs? Dann kein zweiter. */
async function offen(prisma: PrismaClient, kind: TestKind): Promise<boolean> {
  return (await prisma.experiment.count({ where: { kind, status: { in: ["angelegt", "laufend"] } } })) > 0;
}

// ---- Anlegen ----

/** Kleinpreis-Test: Gruppenauswahl aus P6; wartet auf „umgestellt am …“. */
export async function createKleinpreis(prisma: PrismaClient, now: Date = new Date()): Promise<TestView> {
  if (await offen(prisma, "kleinpreis")) throw new Error("Ein Kleinpreis-Test läuft schon oder wartet auf die Umstellung.");
  const { rows } = await loadSortimentCached(prisma);
  const groups = pickSmallPriceGroups(rows.map((r) => ({ articleId: r.articleId, active: r.active, hidden: !!r.hidden, stock: r.stock, price: r.listingVk ?? 0, units365: r.windows["365"]?.qty ?? 0 })));
  if (groups.test.length === 0) throw new Error("Zu wenige Karten zu 4,99 € mit Verkäufen für einen Test.");
  const params = { alt: 4.99, neu: SMALL_PRICE_TEST.testPrice, seed: SMALL_PRICE_TEST.seed, eligible: groups.eligible, umgestelltAm: null as string | null };
  const ids = await prisma.experiment.create({
    data: {
      name: KIND_NAME.kleinpreis,
      kind: "kleinpreis",
      startedAt: now,
      endsAt: new Date(now.getTime() + KIND_WEEKS.kleinpreis * 7 * DAY),
      status: "angelegt",
      groupA: JSON.stringify(groups.test),
      groupB: JSON.stringify(groups.control),
      params: JSON.stringify(params),
    },
  });
  return findTest(prisma, ids.id);
}

/** „Deutsch“-Test: 50 Angebote aus der P5-Funktion, per Los 25/25. */
export async function createDeutsch(prisma: PrismaClient, now: Date = new Date()): Promise<TestView> {
  if (await offen(prisma, "deutsch")) throw new Error("Ein „Deutsch“-Test läuft schon oder wartet auf die Umstellung.");
  const { aggregates } = await loadArticleAggregates(prisma);
  const kandidaten = kandidatenOhneDeutsch(aggregates.map((a) => ({ articleId: a.articleId, active: a.active, hidden: a.hidden, stock: a.stock, ebayActive: a.ebayActive, ebayEndedAt: a.ebayEndedAt, title: a.ebayTitle ?? null })));
  const seed = seedFromText(`deutsch|${dayKey(now.toISOString())}`);
  const plan = planDeutsch(kandidaten, seed);
  if (plan.a.length < 2) throw new Error(`Zu wenige Angebote mit eBay-Titel ohne „Deutsch“ (${kandidaten.length}).`);
  const created = await prisma.experiment.create({
    data: {
      name: KIND_NAME.deutsch,
      kind: "deutsch",
      startedAt: now,
      endsAt: new Date(now.getTime() + KIND_WEEKS.deutsch * 7 * DAY),
      status: "angelegt",
      groupA: JSON.stringify(plan.a),
      groupB: JSON.stringify(plan.b),
      params: JSON.stringify({ seed, titles: plan.titles, eligible: kandidaten.length, umgestelltAm: null }),
    },
  });
  return findTest(prisma, created.id);
}

/** Auslandsporto: ohne Gruppen, läuft ab dem Stichtag. */
export async function createAuslandsporto(prisma: PrismaClient, stichtag: string): Promise<TestView> {
  if (!isDay(stichtag)) throw new Error("Stichtag fehlt (Datum).");
  if (await offen(prisma, "auslandsporto")) throw new Error("Ein Auslandsporto-Vergleich läuft schon.");
  const z = zeitraum(stichtag, KIND_WEEKS.auslandsporto);
  const created = await prisma.experiment.create({
    data: { name: KIND_NAME.auslandsporto, kind: "auslandsporto", startedAt: z.startedAt, endsAt: z.endsAt, status: "laufend", groupA: "[]", groupB: "[]", params: JSON.stringify({ stichtag, weeks: KIND_WEEKS.auslandsporto }) },
  });
  return findTest(prisma, created.id);
}

export async function createPruefpunkte(prisma: PrismaClient, now: Date = new Date()): Promise<TestView> {
  if (await offen(prisma, "pruefpunkte")) throw new Error("Die Prüfpunkte gibt es schon.");
  const created = await prisma.experiment.create({
    data: { name: KIND_NAME.pruefpunkte, kind: "pruefpunkte", startedAt: now, endsAt: new Date(now.getTime() + 365 * DAY), status: "laufend", groupA: "[]", groupB: "[]", params: JSON.stringify({ punkte: neuePruefpunkte() }) },
  });
  return findTest(prisma, created.id);
}

// ---- Lebenslauf ----

/** „Umgestellt am …“: ab diesem Tag läuft die Zeit. */
export async function markUmgestellt(prisma: PrismaClient, id: string, day: string): Promise<TestView> {
  const t = await findTest(prisma, id);
  const status = naechsterStatus(t.status, "umgestellt");
  if (!isDay(day)) throw new Error("Datum der Umstellung fehlt.");
  const z = zeitraum(day, KIND_WEEKS[t.kind] ?? 6);
  await prisma.experiment.update({ where: { id }, data: { status, startedAt: z.startedAt, endsAt: z.endsAt, params: JSON.stringify({ ...t.params, umgestelltAm: day }) } });
  return findTest(prisma, id);
}

export async function beendeTest(prisma: PrismaClient, id: string, now: Date = new Date()): Promise<TestView> {
  const t = await findTest(prisma, id);
  if (t.kind === HONESTY_KIND || t.kind === "spartest") {
    await endExperiment(prisma, id, now);
    return findTest(prisma, id);
  }
  if (t.kind === "sichtbarkeit") throw new Error("Der Sichtbarkeitstest wird mit seinen eigenen Knöpfen beendet (zurück auf die alten Sätze oder Sätze behalten).");
  const status = naechsterStatus(t.status, "beenden");
  const result = t.kind === "auslandsporto" ? await auslandsportoLive(prisma, t, now) : t.kind === "pruefpunkte" ? null : await evaluateGruppenTest(prisma, t, now);
  await prisma.experiment.update({ where: { id }, data: { status, result: result ? JSON.stringify(result) : null, endsAt: now < t.endsAt ? now : t.endsAt } });
  return findTest(prisma, id);
}

export async function verwirfTest(prisma: PrismaClient, id: string): Promise<TestView> {
  const t = await findTest(prisma, id);
  if (t.kind === HONESTY_KIND) throw new Error("Die Ehrlichkeitsprobe wird auf der Seite „Anzeigen“ beendet (dort geht Gruppe A auf den alten Satz zurück).");
  if (t.kind === "sichtbarkeit") throw new Error("Der Sichtbarkeitstest wird mit seinen eigenen Knöpfen beendet; „zurück auf die alten Sätze“ entspricht dem Verwerfen.");
  if (t.kind === "spartest") throw new Error("Den Renner-Spartest mit „Test beenden“ abschließen: Gruppe A geht dabei auf den alten Satz zurück.");
  const status = naechsterStatus(t.status, "verwerfen");
  await prisma.experiment.update({ where: { id }, data: { status } });
  return findTest(prisma, id);
}

/** Haken oder Notiz eines Prüfpunkts; sind alle abgehakt, ist der Test beendet. */
export async function setPruefpunkt(prisma: PrismaClient, id: string, key: string, done: boolean, note: string, now: Date = new Date()): Promise<TestView> {
  const t = await findTest(prisma, id);
  if (t.kind !== "pruefpunkte") throw new Error("Das ist keine Prüfpunkte-Liste.");
  const punkte = setzePruefpunkt((t.params.punkte as Pruefpunkt[]) ?? [], key, done, note, now.toISOString());
  const alleErledigt = punkte.length > 0 && punkte.every((p) => p.done);
  await prisma.experiment.update({
    where: { id },
    data: { params: JSON.stringify({ ...t.params, punkte }), status: alleErledigt ? "beendet" : t.status === "beendet" ? "laufend" : t.status },
  });
  return findTest(prisma, id);
}

// ---- Auswertung ----

/** Gruppen-Test (Kleinpreis, „Deutsch“): DB je Verkauf vor Anzeigen, zu dem Preis, der verkauft wurde. */
export async function evaluateGruppenTest(prisma: PrismaClient, t: TestView, now: Date = new Date()): Promise<TestEvaluation> {
  const to = new Date(Math.min(now.getTime(), t.endsAt.getTime()));
  const len = Math.max(DAY, to.getTime() - t.startedAt.getTime());
  const { allAggregates, costSettings } = await loadArticleAggregates(prisma, { includeHidden: true });
  const shop = shopVolumeFromAggregates(allAggregates, costSettings);
  const info = new Map(allAggregates.map((a) => [a.articleId, a]));
  const rows = await prisma.sale.findMany({
    where: { articleId: { in: [...t.groupA, ...t.groupB] }, soldAt: { gte: new Date(t.startedAt.getTime() - len), lt: to } },
    select: { articleId: true, soldAt: true, qty: true, unitPrice: true },
  });
  const sales: TestSale[] = rows;
  const dbPerSale = (s: TestSale): number => {
    const a = info.get(s.articleId);
    const ref = a?.windows["365"] ?? a?.windows.all;
    const ek = a ? (a.currentEk && a.currentEk > 0 ? a.currentEk : ref && ref.qty > 0 ? ref.ek / ref.qty : null) : null;
    const d = dbBeforeAds({ ek, vk: s.unitPrice, packQty: a?.packQty ?? 1, shop }, costSettings);
    return d ? s.qty * d.db : 0;
  };
  return evaluateTest(sales, t.groupA, t.groupB, t.startedAt, to, (s) => dbPerSale(s));
}

/**
 * Bestellungen aus Österreich und der Schweiz: Artikelumsatz OHNE das Porto vom Käufer (R10) und der Versand-Saldo
 * (Käuferporto minus Portokosten nach den Porto-Einstellungen, mit Tracking, wo es nötig ist).
 */
export async function loadPortoOrders(prisma: PrismaClient, from: Date, to: Date): Promise<PortoOrder[]> {
  const [rows, shipping] = await Promise.all([
    prisma.shopOrder.findMany({
      where: { excluded: false, country: { not: null }, placedAt: { gte: from, lt: to } },
      select: { placedAt: true, country: true, shippingPaid: true, items: { select: { qty: true, unitPrice: true } } },
    }),
    loadOrderShipping(prisma),
  ]);
  return rows.map((o) => {
    const revenue = o.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    return { day: dayKey(o.placedAt.toISOString()), country: o.country, revenue, versand: versandSaldo(o.shippingPaid, o.country, revenue, shipping) };
  });
}

/** Porto vom Käufer minus Portokosten einer Auslandsbestellung (Brief, plus Tracking ab der Schwelle); ohne Käuferporto-Angabe 0. */
export function versandSaldo(shippingPaid: number | null, country: string | null, revenue: number, shipping: OrderShippingSettings): number {
  const tracked = isTrackedForeign(country, revenue, shipping);
  const kosten = shipping.foreignLetter + (tracked ? shipping.foreignTracking : 0);
  return Math.round(((shippingPaid ?? shipping.foreignBuyerPays) - kosten) * 100) / 100;
}

export async function auslandsportoLive(prisma: PrismaClient, t: TestView, now: Date = new Date()): Promise<PortoVergleich> {
  const stichtag = isDay(t.params.stichtag) ? t.params.stichtag : dayKey(t.startedAt.toISOString());
  const weeks = typeof t.params.weeks === "number" ? t.params.weeks : KIND_WEEKS.auslandsporto;
  const today = dayKey((now < t.endsAt ? now : t.endsAt).toISOString());
  const from = new Date(t.startedAt.getTime() - weeks * 7 * DAY);
  const orders = await loadPortoOrders(prisma, from, new Date(t.endsAt.getTime() + DAY));
  return vergleichAuslandsporto(orders, stichtag, weeks, today);
}

/** Auswertung für die Seite: gespeichert bei beendeten, live bei laufenden. */
export async function ergebnisFuer(prisma: PrismaClient, t: TestView, now: Date = new Date()): Promise<TestEvaluation | PortoVergleich | null> {
  if (t.kind === "pruefpunkte" || t.kind === "sichtbarkeit" || t.status === "angelegt" || t.status === "verworfen") return null;
  if (t.status === "beendet" && t.result) return t.result as TestEvaluation | PortoVergleich;
  if (t.kind === "auslandsporto") return auslandsportoLive(prisma, t, now);
  if (t.kind === HONESTY_KIND || t.kind === "spartest") return evaluateExperiment(prisma, (await listExperiments(prisma, t.kind)).find((e) => e.id === t.id) as ExperimentView, now);
  return evaluateGruppenTest(prisma, t, now);
}

/** Für den Morgenbericht: laufende und beendete Tests (ohne Prüfpunkte) mit Endtag. */
export async function loadTestsForReport(prisma: PrismaClient): Promise<TestEnde[]> {
  const rows = await prisma.experiment.findMany({ where: { status: { in: ["laufend", "beendet"] }, kind: { not: "pruefpunkte" } }, select: { id: true, name: true, kind: true, status: true, endsAt: true } });
  return rows.map((e) => ({ id: e.id, name: e.name, kind: e.kind, status: e.status, endDay: dayKey(e.endsAt.toISOString()) }));
}
