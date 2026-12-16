import type { PrismaClient } from "@prisma/client";
import { abverkaufMindestsatz } from "../ads/abverkaufMindestsatz";
import { setzeArtikelJetzt } from "../ads/anzeigenAutomatik";
import { currentRate, loadRateHistory, setTestRates } from "../ads/rates";
import { loadArticleAggregatesCached } from "../dashboard/sortimentCache";
import { dayKey } from "../orders/days";
import { pickRenner } from "./honesty";
import { seedFromText, splitByLot } from "./split";
import { articlesInRunningTests, type HonestyParams } from "./store";

/**
 * Renner-Spartest (Chris 15.12.2026: „Nimm die 60 Top-Artikel und mach ab heute eine Woche“). Gegenstück zum Sichtbarkeitstest: Ziel ist ein höherer
 * Gesamt-ROAS, also Satz bei den Rennern sparen, ohne Umsatz zu verlieren. Die 60 Angebote mit den meisten Verkäufen in 90 Tagen (aktiv, Bestand,
 * ohne Ladenhüter-Werbung und andere Tests) werden per Los geteilt: A 3 Punkte günstiger (mindestens 4 %), B bleibt. Beide Gruppen ruhen für die
 * Montags-Runde. Auswertung wie die Ehrlichkeitsprobe (Stück, Umsatz, DB nach Anzeigengebühr, gegen B und gegen die Woche davor); am Ende geht A
 * auf den alten Satz zurück (`endExperiment`).
 */
export const SPARTEST_KIND = "spartest";
export const SPARTEST_NAME = "Renner-Spartest Anzeigensatz";
export const SPARTEST_ANZAHL = 60;
export const SPARTEST_PUNKTE = 3;
export const SPARTEST_MIN = 4;
export const SPARTEST_TAGE = 7;
/** Freigabe von Chris (15.12.2026, „ab heute eine Woche“): der Takt startet den Test einmal von selbst, wenn bis zu diesem Berliner Tag keiner läuft. */
export const SPARTEST_AUTOSTART_BIS = "2026-12-16";

const DAY = 86_400_000;

export const spartestSatz = (rate: number): number => Math.max(SPARTEST_MIN, Math.round((rate - SPARTEST_PUNKTE) * 10) / 10);

export interface SpartestParams extends HonestyParams {
  /** Neuer Satz je Artikel der Gruppe A. */
  testRates: Record<string, number>;
}

export async function startSpartest(prisma: PrismaClient, now: Date = new Date()): Promise<{ id: string; a: string[]; b: string[]; testRates: Record<string, number> }> {
  if (await prisma.experiment.findFirst({ where: { kind: SPARTEST_KIND, status: "laufend" } })) throw new Error("Der Renner-Spartest läuft schon.");
  const heute = dayKey(now.toISOString());
  const [{ aggregates }, inTest, history, sales] = await Promise.all([
    loadArticleAggregatesCached(prisma),
    articlesInRunningTests(prisma),
    loadRateHistory(prisma),
    prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: new Date(now.getTime() - 90 * DAY) } }, _sum: { qty: true } }),
  ]);
  const sold = new Map(sales.map((s) => [s.articleId, s._sum.qty ?? 0]));
  const renner = pickRenner(
    aggregates
      .filter((a) => !inTest.has(a.articleId) && abverkaufMindestsatz(a.articleId, heute) === null)
      .map((a) => ({ articleId: a.articleId, sold90: sold.get(a.articleId) ?? 0, stock: a.stock, offerActive: a.ebayActive === true && !!a.ebayItemId })),
    SPARTEST_ANZAHL
  );
  if (renner.length < 20) throw new Error(`Zu wenige Renner mit aktivem Angebot und Bestand (${renner.length}).`);
  const seed = seedFromText(`${SPARTEST_KIND}|${heute}`);
  const { a, b } = splitByLot(renner, seed);
  const prevRates: Record<string, number> = {};
  for (const id of renner) prevRates[id] = currentRate(history.get(id)).rate;
  const testRates: Record<string, number> = {};
  for (const id of a) testRates[id] = spartestSatz(prevRates[id]);
  const params: SpartestParams = { rateA: -SPARTEST_PUNKTE, seed, startDay: heute, prevRates, testRates };
  const created = await prisma.experiment.create({
    data: { name: SPARTEST_NAME, kind: SPARTEST_KIND, startedAt: now, endsAt: new Date(now.getTime() + SPARTEST_TAGE * DAY), status: "laufend", groupA: JSON.stringify(a), groupB: JSON.stringify(b), params: JSON.stringify(params) },
  });
  await setTestRates(prisma, a.map((id) => ({ articleId: id, newRate: testRates[id], reason: `${SPARTEST_NAME}: Gruppe A ${SPARTEST_PUNKTE} Punkte günstiger` })), now);
  return { id: created.id, a, b, testRates };
}

/** Einmaliger Start durch den Takt (Freigabe Chris 15.12.2026), solange es noch keinen Spartest gibt; Sätze sofort zu eBay. Wirft nie. */
export async function spartestAutostart(prisma: PrismaClient, now: Date = new Date()): Promise<void> {
  try {
    if (dayKey(now.toISOString()) > SPARTEST_AUTOSTART_BIS) return;
    if ((await prisma.experiment.count({ where: { kind: SPARTEST_KIND } })) > 0) return;
    const s = await startSpartest(prisma, now);
    const r = await setzeArtikelJetzt(prisma, s.a, "Renner-Spartest (Start)");
    console.log(`[spartest] gestartet: A ${s.a.length}, B ${s.b.length}; eBay ${r ? JSON.stringify(r.zaehler) : "später (anderer Lauf aktiv, Nacht gleicht ab)"}`);
  } catch (e) {
    console.error("[spartest] Autostart fehlgeschlagen:", e);
  }
}
