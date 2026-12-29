import type { PrismaClient } from "@prisma/client";
import { buildImportPlan } from "../pipeline/importPlan";
import { persistImportPlan } from "../pipeline/persist";
import { deactivateMissing, persistMasters } from "./masters";
import { recordPurchases } from "./purchases";
import { loadActiveCostSettings } from "../dashboard/queries";
import { currentRate, loadRateHistory } from "../ads/rates";
import { loadAdRate, loadEbayPromo } from "../orders/ebayPromo";
import { effectiveAdRate, saleFees, windowFeeTotals, windowShippingTotals, type FeeSale } from "../pricing/ebayFees";
import { persistShopOrders, resolveSalesToArticles } from "../orders/persist";
import { raeumeZusammengefuehrteAuf } from "../orders/zusammengefuehrt";
import { BillbeeClient, type BillbeeConfig } from "./client";
import { loadBillbeeConfig } from "./credentials";
import { rarityFromTitle } from "../market/rarity";
import { isPokemonArticleName } from "../parsing/cardFilter";
import { LOOKBACK_DAYS, cancelledOrderRefs, extractOrderMeta, makeCanonicalizer, summarizeRecentOrders, type OrderCheck, dedupeOrders, diagnoseOrders, recentOrderDays, extractSales, mapOrders, mapProduct, type MasterProduct, type OrderDiagnostics } from "./map";

/**
 * Zieht Artikelstamm (Bestand, VK, EK) und Bestellungen der gesamten Historie aus der Billbee-API
 * und schreibt sie ueber die Pipeline (`pipeline/importPlan.ts`, `pipeline/persist.ts`). Es gibt keinen Datei-Import mehr (Seite /import am 05.12.2026 entfernt).
 *
 * Ersetzt werden alle Fenster 30/90/365/Gesamt -- alles kommt aus denselben Bestellungen.
 */

export interface BillbeeSyncOptions {
  config?: BillbeeConfig | null;
  fetchFn?: typeof fetch;
  now?: Date;
  minGapMs?: number;
  sleep?: (ms: number) => Promise<void>;
  /** Bestellstatus-IDs, die nicht zaehlen. Standard: Umgebungsvariable BILLBEE_EXCLUDE_STATES, sonst 8 (storniert). */
  excludeStates?: number[];
  /** Fortschritt fuer die Anzeige (Seitenleiste): Prozent 0..100 und was gerade passiert. */
  onProgress?: (percent: number, label: string) => void;
}

export interface BillbeeSyncReport {
  products: number;
  /** Artikel, die der Stamm als deaktiviert fuehrt oder die gar nicht mehr darin stehen -> "ausgelaufen". */
  deactivated: number;
  orders: number;
  /** Einzelverkaeufe (Bestellpositionen), die gespeichert wurden. */
  sales: number;
  /** Artikel, bei denen Billbee eine eBay-Artikelnummer geliefert hat. */
  ebayItemIds: number;
  /** Aus Bestandszuwaechsen erkannte Einkaeufe in diesem Lauf. */
  purchasesDetected: number;
  /** Stammartikel, die nach der Namens-Normalisierung denselben Artikel ergeben (z. B. Einzelkarte und Playset). */
  duplicateMasters: number;
  /** Artikel, bei denen Billbee einen Mindest-/Meldebestand liefert (0 = Feld nicht gepflegt oder nicht geliefert). */
  minStockCount: number;
  windows: { window: string; articles: number; units: number }[];
  /** Auffaelligkeiten in den gelieferten Bestellungen (Doppelte, gebrochene Mengen, Spitzenreiter). */
  diagnostics: OrderDiagnostics;
  /** Bestellungen der letzten Tage je Datum/Status und juengster Bestellzeitpunkt (Pruefung auf fehlende Bestellungen von heute). */
  recent: ReturnType<typeof recentOrderDays>;
  /** Bestellungen der letzten 60 Tage in Kurzform: fuer die Suche "Bestellung pruefen" (wurde sie geliefert, zaehlt sie, fehlt ein Artikel?). */
  recentOrders: OrderCheck[];
  /** Verkaeufe, deren Name keinem Artikel entsprach und die ueber den Set-Code im Namen zugeordnet wurden. */
  salesMatchedBySetCode: number;
  /** Pokemon-Artikel, die bei diesem Abgleich neu ausgeblendet wurden. */
  pokemonHidden: number;
  startedAt: string;
  finishedAt: string;
}

export class BillbeeNotConfigured extends Error {
  constructor() {
    super("Billbee ist noch nicht verbunden: Zugangsdaten in den Einstellungen eintragen.");
  }
}

function excludeStatesFromEnv(): number[] {
  const raw = process.env.BILLBEE_EXCLUDE_STATES;
  if (raw === undefined) return [8];
  return raw
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
}

export async function syncBillbee(prisma: PrismaClient, opts: BillbeeSyncOptions = {}): Promise<BillbeeSyncReport> {
  const config = opts.config === undefined ? (await loadBillbeeConfig(prisma)).config : opts.config;
  if (!config) throw new BillbeeNotConfigured();
  const startedAt = new Date().toISOString();
  const now = opts.now ?? new Date();
  const client = new BillbeeClient(config, { fetchFn: opts.fetchFn, minGapMs: opts.minGapMs, sleep: opts.sleep });

  const progress = (pct: number, label: string) => opts.onProgress?.(Math.max(0, Math.min(100, Math.round(pct))), label);
  progress(1, "Verbinde mit Billbee …");

  // 1. Artikelstamm (0 bis 20 %)
  const rawProducts = await client.getAll<Record<string, unknown>>("/products", {}, 250, 400, (p, t) => progress(1 + (19 * p) / Math.max(1, t), `Artikelstamm laden (Seite ${p} von ${t})`));
  const masters = rawProducts.map(mapProduct).filter((m): m is MasterProduct => m !== null);

  // 2. Bestellungen (gesamte Historie)
  const since = new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000);
  progress(20, "Bestellungen laden …");
  const fetched = await client.getAll<Record<string, unknown>>("/orders", {
    minOrderDate: since.toISOString().slice(0, 10),
    // Billbee liest ein reines Datum als 00:00 Uhr: mit "heute" fehlten alle Bestellungen des heutigen Tages bis zum naechsten Tag
    // (sichtbar als Bestandsabgang ohne Verkauf). Darum bis einschliesslich morgen.
    maxOrderDate: new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10),
  }, 250, 400, (p, t) => progress(20 + (50 * p) / Math.max(1, t), `Bestellungen laden (Seite ${p} von ${t})`));
  // Der Bestellabruf dauert (gesamte Historie, Pause zwischen den Seiten). Billbee bucht den Bestand beim Eingang einer Bestellung ab;
  // ist sie erst NACH dem Laden des Artikelstamms eingegangen, steht sie in den Verkaeufen, der Bestand aber noch auf dem alten Wert.
  // Darum wird der Stamm direkt vor dem Speichern noch einmal gelesen (still, wenige Seiten) und liefert Bestand und Grenzen.
  progress(71, "Bestand aktualisieren …");
  let stockMasters = masters;
  try {
    const rawFresh = await client.getAll<Record<string, unknown>>("/products", {}, 250, 400);
    const fresh = rawFresh.map(mapProduct).filter((m): m is MasterProduct => m !== null);
    if (fresh.length > 0) stockMasters = fresh;
  } catch {
    // Zweiter Abruf gescheitert: es bleibt beim ersten Stand (der Lauf selbst soll deshalb nicht scheitern).
  }
  progress(72, "Bestellungen auswerten …");
  const { orders, duplicates } = dedupeOrders(fetched);
  const canonical = makeCanonicalizer(masters, rarityFromTitle);
  const results = mapOrders(orders, masters, { now, excludeStates: opts.excludeStates ?? excludeStatesFromEnv(), canonical });

  // 3. Plan + Schreiben ueber die bestehende Pipeline
  const costSettings = await loadActiveCostSettings(prisma);
  // Einzelverkaeufe (Datum, Menge, Preis): Grundlage der Fenster-Gebuehr UND (unten) der gespeicherten Verkaeufe.
  const excludeStates = opts.excludeStates ?? excludeStatesFromEnv();
  const rawSales = extractSales(orders, { excludeStates, canonical });
  // Gebuehr der Fenster aus denselben Verkaeufen und mit derselben Rechnung wie die Bestellseiten (Festbetrag je Bestellung, Aktion nach Datum,
  // Anzeigen: Satz je Angebot, sonst der globale Satz); Kern in pricing/ebayFees.ts.
  const windowFees = await feesPerWindow(prisma, results, rawSales, costSettings);
  // Vom Käufer gezahlter Versand je Fenster und Artikel (Nettoumsatz/DB; das Porto steht unverändert in den Kosten).
  const windowShipping = windowShippingTotals(results, rawSales.map((r) => ({ key: r.nameNormalized, soldAt: r.soldAt, shipping: r.shipping ?? 0 })));
  const plan = buildImportPlan(results, costSettings, { windowFees, windowShipping });
  progress(78, "Verkaufszahlen speichern …");
  await persistImportPlan(prisma, plan);
  progress(86, "Artikel und Bestand speichern …");
  const { artikelPersist, ebayIds, minStockCount, duplicateMasters } = await persistMasters(prisma, stockMasters);

  progress(93, "Einzelverkäufe speichern …");
  // Einzelverkaeufe (Datum, Menge, Preis): ersetzt bei jedem Abruf alle.
  const articleRows = await prisma.article.findMany({ select: { id: true, nameNormalized: true, nameRaw: true } });
  const idByName = new Map(articleRows.map((a) => [a.nameNormalized, a.id]));
  const { rows: resolved, matchedBySetCode } = await resolveSalesToArticles(prisma, rawSales);
  const saleRows = resolved.flatMap((r) => (r.articleId ? [{ articleId: r.articleId, soldAt: r.soldAt, qty: r.qty, unitPrice: r.unitPrice, orderRef: r.orderRef, source: "billbee-api" }] : []));
  await prisma.sale.deleteMany({ where: { source: "billbee-api" } });
  // Vorläufige Einzelverkäufe aus eBay, deren Bestellung Billbee jetzt liefert, fallen weg (keine Doppelzählung).
  const billbeeRefs = [...new Set(saleRows.map((s) => s.orderRef).filter((r): r is string => !!r))];
  for (let i = 0; i < billbeeRefs.length; i += 500) await prisma.sale.deleteMany({ where: { source: "ebay-api", orderRef: { in: billbeeRefs.slice(i, i + 500) } } });
  for (let i = 0; i < saleRows.length; i += 500) await prisma.sale.createMany({ data: saleRows.slice(i, i + 500) });
  // Bestellungen fuer die Bestellseiten (letzte 400 Tage). Beim vollen Abruf gilt alles als schon gemeldet.
  // Der allererste Lauf legt den Altbestand an: der gilt als gemeldet. Danach bleibt eine neu entdeckte Bestellung ungemeldet, damit sie aufs Handy kommt.
  const firstOrderImport = (await prisma.shopOrder.count()) === 0;
  await persistShopOrders(prisma, resolved, { markNotified: firstOrderImport, now, meta: extractOrderMeta(orders), cancelledRefs: cancelledOrderRefs(orders, excludeStates) });
  // Bestellungen, die Billbee nicht mehr liefert (dort zusammengefasst): sonst zaehlen sie neben der Zielbestellung doppelt.
  await raeumeZusammengefuehrteAuf(prisma, orders.map((o) => o.OrderNumber ?? o.BillBeeOrderId).filter((r) => r !== undefined && r !== null).map(String), since, now);
  // Einkaeufe aus Bestandszuwaechsen erkennen (nach dem Neuaufbau der Verkaeufe, damit zwischenzeitlich verkaufte Stueck mitzaehlen).
  const purchasesDetected = await recordPurchases(prisma, artikelPersist.stockIncreases, artikelPersist.previousApiRunAt, now);

  // Chris 29.12.2026: Pokemon und Magic gehoeren ins Sortiment und in die Zahlen (Filter nach Spiel). Die frueher automatisch
  // ausgeblendeten Pokemon-Artikel werden einmalig wieder eingeblendet; danach gilt nur noch das manuelle Ausblenden.
  let pokemonHidden = 0;
  const markerKey = "spiele-sichtbar-v1";
  if (!(await prisma.appSetting.findUnique({ where: { key: markerKey } }))) {
    const pokemon = articleRows.filter((a) => isPokemonArticleName(a.nameRaw)).map((a) => a.id);
    if (pokemon.length > 0) await prisma.article.updateMany({ where: { id: { in: pokemon }, hidden: true }, data: { hidden: false } });
    await prisma.appSetting.create({ data: { key: markerKey, value: new Date().toISOString() } });
  }

  progress(98, "Abschließen …");
  // Alles, was der Stamm nicht (mehr) aktiv fuehrt, ist ausgelaufen.
  const deactivated = await deactivateMissing(prisma, stockMasters);

  for (const r of results) {
    await prisma.importBatch.create({
      data: { kind: "billbee", window: r.window, windowFrom: r.windowFrom, windowTo: r.windowTo, fileName: "Billbee-API", rowCount: r.rows.length, matchedCount: 0, unmatchedCount: 0 },
    });
  }
  await prisma.importBatch.create({
    data: { kind: "billbee_artikel", fileName: "Billbee-API", rowCount: masters.length, matchedCount: masters.length, unmatchedCount: 0 },
  });

  return {
    products: masters.length,
    deactivated,
    orders: orders.length,
    sales: saleRows.length,
    ebayItemIds: ebayIds,
    purchasesDetected,
    duplicateMasters,
    minStockCount,
    diagnostics: diagnoseOrders(orders, duplicates, { excludeStates }),
    recent: recentOrderDays(orders, now),
    salesMatchedBySetCode: matchedBySetCode,
    pokemonHidden,
    recentOrders: summarizeRecentOrders(orders, now, (n) => idByName.has(n), { excludeStates }),
    windows: results.map((r) => ({ window: r.window, articles: r.rows.length, units: r.rows.reduce((s, x) => s + x.qty, 0) })),
    startedAt,
    finishedAt: new Date().toISOString(),
  };
}

/**
 * eBay-Gebuehr (Provision + Anzeigen) je Fenster und Artikel aus den Einzelverkaeufen: gleiche Rechnung wie die Bestellseiten (`saleFees`).
 * Satz je Angebot (`AdRate`, neuester Eintrag) wo vorhanden, sonst der EINE globale Satz der kostensaetze.
 */
async function feesPerWindow(
  prisma: PrismaClient,
  results: ReturnType<typeof mapOrders>,
  rawSales: ReturnType<typeof extractSales>,
  costSettings: Awaited<ReturnType<typeof loadActiveCostSettings>>
) {
  const [promo, global, history, articles] = await Promise.all([
    loadEbayPromo(prisma),
    loadAdRate(prisma),
    loadRateHistory(prisma),
    prisma.article.findMany({ select: { id: true, nameNormalized: true } }),
  ]);
  const idByName = new Map(articles.map((a) => [a.nameNormalized, a.id]));
  const offerPercent = (name: string): number | null => {
    const id = idByName.get(name);
    const entry = id ? currentRate(history.get(id)).entry : null;
    return entry ? entry.rate : null;
  };
  const sales: FeeSale[] = rawSales.map((r) => ({ key: r.nameNormalized, soldAt: r.soldAt, qty: r.qty, unitPrice: r.unitPrice, orderRef: r.orderRef, adRate: effectiveAdRate(offerPercent(r.nameNormalized), global) }));
  return windowFeeTotals(results, sales, saleFees(sales, costSettings, promo));
}
