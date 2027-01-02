import { cardmarketPfadSicher } from "../market/cardmarketDirekt";
import { ITEM_ID_RE, buildListedIndex, listedDaysAtLeast, type ListedSample } from "./listedAge";
import { letzteEchteAenderung } from "./aktionspreis";
import type { PrismaClient } from "@prisma/client";
import type { SaleWindowKey } from "../parsing/date";
import { buildDashboardViewModel, type ArticleAggregate, type DashboardViewModel } from "./viewModel";
import { marketValueOf, type LatestQuote } from "./marketComparison";
import { verkaufstempoMonat } from "./pace";
import { bestandTage } from "../reorder/radar";
import { orderStats } from "./orderStats";
import { LIVE_COST_SETTINGS, applyOrderShipping, withUmsatzsteuer, type CostSettingsValues } from "../pricing/costSettings";
import { loadAdRate, loadEbayPromo, loadOrderShipping } from "../orders/ebayPromo";
import type { EbayPromo } from "../pricing/ebayFees";
import { PREISKALKULATION_UST } from "../tax/regime";
import { loadAngebotErledigt } from "../traffic/angebotErledigt";
import { ebayPreisFrisch } from "../ebay/preisFrisch";
import { NUR_BESTAETIGT } from "../billbee/einkaufStatus";

export interface ArticleAggregatesResult {
  aggregates: ArticleAggregate[];
  /** Alle Artikel, auch manuell ausgeblendete: Grundlage fuer Shop-Summen (Umsatz, Stueck), die nicht schrumpfen duerfen. */
  allAggregates: ArticleAggregate[];
  costSettings: CostSettingsValues;
  /** Laufende eBay-Gebuehrenaktion (Einstellung), fuer "Gewinn heute" im Sortiment; null = keine. */
  promo: EbayPromo | null;
}

/**
 * Laedt die aktive (`active=true`) `CostSettings`-Version aus der DB, sonst
 * die Konzept-Defaults (KONZEPT §7.3). Wiederverwendet von allen Seiten, die
 * mit den Kostensaetzen rechnen, sowie von `/einstellungen` (aktueller Stand).
 *
 * Zwei Werte kommen NICHT aus der Kostensatz-Tabelle, damit es je Zahl nur eine Quelle gibt: der globale Anzeigensatz (Einstellung `ebayAds`,
 * Karte "eBay-Gebuehren") und das Porto (Einstellung `orderShipping`, Karte "Porto je Bestellung"). Die alten Spalten adFeeRate* und die
 * doppelten Porto-Spalten der Tabelle werden nicht mehr gelesen.
 */
export async function loadActiveCostSettings(prisma: PrismaClient): Promise<CostSettingsValues> {
  const [base, adFeeRate, shipping] = await Promise.all([loadCostSettingsRow(prisma), loadAdRate(prisma), loadOrderShipping(prisma)]);
  // adFeeRateSingle/Min/Good: veraltete Felder, die Aufrufer ausserhalb des Kostenkerns noch lesen; sie zeigen auf denselben einen Satz.
  return applyOrderShipping({ ...base, adFeeRate, adFeeRateSingle: adFeeRate, adFeeRateMin: adFeeRate, adFeeRateGood: adFeeRate }, shipping);
}

async function loadCostSettingsRow(prisma: PrismaClient): Promise<CostSettingsValues> {
  const active = await prisma.costSettings.findFirst({
    where: { active: true },
    orderBy: { version: "desc" },
  });
  if (!active) return LIVE_COST_SETTINGS;
  return {
    buyShippingUnderFive: active.buyShippingUnderFive,
    buyShippingShareFactor: active.buyShippingShareFactor,
    shippingSingle: active.shippingSingle,
    shippingPack: active.shippingPack,
    registeredCostPerShipment: active.registeredCostPerShipment,
    registeredThreshold: active.registeredThreshold,
    registeredStampsPerYear: active.registeredStampsPerYear,
    packagingSingle: active.packagingSingle,
    packagingPack: active.packagingPack,
    fixedYearlyEbayShop: active.fixedYearlyEbayShop,
    fixedYearlyBillbee: active.fixedYearlyBillbee,
    fixedYearlyLexoffice: active.fixedYearlyLexoffice,
    fixedYearlyPackagingLicense: active.fixedYearlyPackagingLicense,
    fixedYearlyOther: active.fixedYearlyOther,
    ebayCommissionRate: active.ebayCommissionRate,
    ebayCommissionVat: active.ebayCommissionVat,
    ebayCommissionFixed: active.ebayCommissionFixed,
    adFeeRate: LIVE_COST_SETTINGS.adFeeRate,
    adFeeRateSingle: LIVE_COST_SETTINGS.adFeeRate,
    adFeeRateMin: LIVE_COST_SETTINGS.adFeeRate,
    adFeeRateGood: LIVE_COST_SETTINGS.adFeeRate,
    volumeBasedCosts: active.volumeBasedCosts,
    shippingDomesticLow: active.shippingDomesticLow,
    shippingDomesticHigh: active.shippingDomesticHigh,
    shippingHighShare: active.shippingHighShare,
    itemsPerOrder: active.itemsPerOrder,
    packagingYearly: active.packagingYearly,
    buyOrdersPerYear: active.buyOrdersPerYear,
  };
}

/**
 * Gemeinsamer Loader (PAGES_CONCEPT Vorarbeit): Prisma -> `ArticleAggregate[]`
 * + `CostSettingsValues`. Basis fuer den Dashboard-View-Model UND alle
 * eigenstaendigen Seiten (/sortiment, …), damit
 * nicht jede Seite ihre eigene Prisma-Query schreibt.
 */
export async function loadArticleAggregates(
  prisma: PrismaClient,
  opts: { includeHidden?: boolean } = {}
): Promise<ArticleAggregatesResult> {
  const [articles, latestMarketPrices, costSettings, itemFacts, lastSales, recentSales, stockMoves, lastPriceChanges, lastEkChanges, lastPurchases, firstSales, angebotErledigt, promo] = await Promise.all([
    prisma.article.findMany({
      where: { isCard: true },
      include: { saleWindows: true },
    }),
    prisma.marketPrice.findMany({
      orderBy: { fetchedAt: "desc" },
    }),
    loadActiveCostSettings(prisma),
    // eBay-Artikelnummern aus den Verkaufsberichten: Rueckfall, wenn der Shop-Abruf sie nicht geliefert hat.
    prisma.ebayListingFact.findMany({
      where: { articleId: { not: null } },
      select: { articleId: true, ebayItemId: true, titleRaw: true },
      orderBy: { reportTo: "desc" },
    }),
    // Letzter Einzelverkauf je Artikel (Spalte "Letzter Verkauf")
    prisma.sale.groupBy({ by: ["articleId"], _max: { soldAt: true } }),
    // Einzelverkaeufe des letzten Jahres fuer das gewichtete Verkaufstempo
    prisma.sale.findMany({ where: { soldAt: { gte: new Date(Date.now() - 366 * 86_400_000) } }, select: { articleId: true, soldAt: true, qty: true, orderRef: true, unitPrice: true } }),
    // Bestandsbewegungen des letzten Jahres: Tage mit Bestand fuers Verkaufstempo (gleiche Rechnung wie das Einkauf-Radar)
    prisma.stockMovement.findMany({ where: { at: { gte: new Date(Date.now() - 370 * 86_400_000) } }, select: { articleId: true, at: true, before: true, after: true } }),
    // Letzte VK-Aenderung je Artikel (Billbee-Abgleich und eBay-Shop-Abruf schreiben sie mit)
    prisma.priceChange.findMany({ select: { articleId: true, at: true, before: true, after: true } }),
    // Letzte EK-Aenderung (Billbee-Abgleich) und letzter Einkauf (Einkaufsliste): das Spaetere zeigt, wie aktuell der EK ist
    prisma.ekChange.groupBy({ by: ["articleId"], _max: { at: true } }),
    prisma.purchase.groupBy({ by: ["articleId"], where: NUR_BESTAETIGT, _max: { date: true } }),
    // Erster Einzelverkauf je Artikel: Grundlage fuer das geschaetzte Mindestalter des eBay-Angebots (listedAge.ts)
    prisma.sale.groupBy({ by: ["articleId"], _min: { soldAt: true } }),
    // Erledigt-Haken des Angebots-Checks (AppSetting, siehe traffic/angebotErledigt.ts)
    loadAngebotErledigt(prisma),
    loadEbayPromo(prisma),
  ]);
  const lastEkAtByArticle = new Map<string, Date>();
  for (const c of lastEkChanges) if (c._max.at) lastEkAtByArticle.set(c.articleId, c._max.at);
  for (const c of lastPurchases) {
    const d = c._max.date;
    if (d && (!lastEkAtByArticle.has(c.articleId) || d > lastEkAtByArticle.get(c.articleId)!)) lastEkAtByArticle.set(c.articleId, d);
  }
  // Aktionsabschlag und Rücksprung nach Aktionsende zählen nicht als Preisänderung (Chris, 15.12.2026).
  const lastPriceChangeByArticle = letzteEchteAenderung(lastPriceChanges);
  const salesByArticle = new Map<string, { soldAt: Date; qty: number; unitPrice: number }[]>();
  for (const s of recentSales) (salesByArticle.get(s.articleId) ?? salesByArticle.set(s.articleId, []).get(s.articleId)!).push(s);
  const nowForPace = new Date();
  const movesByArticle = new Map<string, { at: Date; before: number; after: number }[]>();
  for (const m of stockMoves) (movesByArticle.get(m.articleId) ?? movesByArticle.set(m.articleId, []).get(m.articleId)!).push(m);
  const lastSoldByArticle = new Map(lastSales.map((s) => [s.articleId, s._max.soldAt]));
  const firstSoldByArticle = new Map(firstSales.map((s) => [s.articleId, s._min.soldAt]));
  const factItemByArticle = new Map<string, string>();
  for (const f of itemFacts) if (f.articleId && f.ebayItemId && !factItemByArticle.has(f.articleId)) factItemByArticle.set(f.articleId, f.ebayItemId);
  // Jüngster eBay-Titel je Artikel aus den Verkaufsberichten (Angebots-Check: Titelprüfung); die Liste ist nach Berichtsende absteigend.
  const factTitleByArticle = new Map<string, string>();
  for (const f of itemFacts) if (f.articleId && f.titleRaw && !factTitleByArticle.has(f.articleId)) factTitleByArticle.set(f.articleId, f.titleRaw);
  const listedSamples: ListedSample[] = [];
  for (const a of articles) {
    const itemId = a.ebayItemId ?? factItemByArticle.get(a.id) ?? null;
    // Bekannter Angebotsstart ist die bessere Stütze: der erste Verkauf des ARTIKELS kann vor einem neu eingestellten Angebot liegen und
    // schob die Schätzung für alle kleineren Nummern um Jahre zurück.
    const first = a.ebayListedAt ?? firstSoldByArticle.get(a.id);
    if (itemId && ITEM_ID_RE.test(itemId) && first) listedSamples.push({ itemId: Number(itemId), firstSoldAt: first });
  }
  const listedIndex = buildListedIndex(listedSamples);

  // Juengsten Marktpreis je Artikel merken (Liste ist bereits fetchedAt-desc sortiert).
  const latestQuoteByArticle = new Map<string, LatestQuote>();
  for (const mp of latestMarketPrices) {
    if (latestQuoteByArticle.has(mp.articleId)) continue;
    let how: string | null = null;
    let usedCode: string | null = null;
    let cmPfad: string | null = null;
    let unsicher = false;
    try {
      const parsed = mp.raw ? (JSON.parse(mp.raw) as { how?: string; code?: string; cmPfad?: string; mehrere?: string; rang?: boolean }) : null;
      unsicher = !!parsed?.mehrere || !!parsed?.rang;
      how = parsed?.how ?? null;
      usedCode = parsed?.code ?? null;
      cmPfad = cardmarketPfadSicher(parsed?.cmPfad);
      // Sicher zugeordnet (eindeutig, kein Mittelwert/v-Nummer/Rang): Link direkt auf das Produkt, aus dem der Marktwert stammt
      if (mp.matchQuality === "eindeutig" && mp.idProduct && !parsed?.mehrere && !parsed?.rang) cmPfad = `idProduct:${mp.idProduct}`;
    } catch {
      how = null;
    }
    latestQuoteByArticle.set(mp.articleId, {
      priceFrom: mp.priceFrom,
      priceTrend: mp.priceTrend,
      priceAvg30: mp.priceAvg30,
      priceAvg7: mp.priceAvg7,
      priceAvg1: mp.priceAvg1,
      available: mp.available,
      fetchedAt: mp.fetchedAt,
      matchQuality: mp.matchQuality,
      priceMin: mp.priceMin,
      priceMax: mp.priceMax,
      variants: mp.variants,
      how,
      usedCode,
      cmPfad,
      unsicher,
    });
  }

  const globalStand = articles.flatMap((a) => a.saleWindows.map((sw) => sw.snapshotDate)).reduce<Date | null>((m, d) => (!m || d > m ? d : m), null);
  const aggregates: ArticleAggregate[] = articles.map((article) => {
    const quote = latestQuoteByArticle.get(article.id);
    const windows: ArticleAggregate["windows"] = {};
    for (const sw of article.saleWindows) {
      const key = sw.window as SaleWindowKey;
      const existing = windows[key];
      if (existing) {
        // Mehrere Snapshots desselben Fensters (sollte durch die Unique-
        // Constraint kaum vorkommen) -- konservativ aufsummieren.
        existing.qty += sw.qty;
        existing.revenue += sw.revenue;
        existing.revenueNetto = (existing.revenueNetto ?? existing.revenue - sw.revenue) + (sw.revenueNetto ?? sw.revenue);
        existing.versand = (existing.versand ?? 0) + (sw.versand ?? 0);
        existing.ek += sw.ek;
        existing.ebayFeeTotal += sw.ebayFeeTotal;
        existing.shippingCost += sw.shippingCost;
        existing.dbI += sw.dbI;
        existing.dbII += sw.dbII;
        existing.fixedCostShare += sw.fixedCostShare;
        existing.avgPrice = existing.qty > 0 ? existing.revenue / existing.qty : 0;
        existing.rank = existing.rank ?? sw.rank ?? null;
      } else {
        windows[key] = {
          qty: sw.qty,
          revenue: sw.revenue,
          revenueNetto: sw.revenueNetto ?? sw.revenue,
          versand: sw.versand ?? 0,
          ek: sw.ek,
          ebayFeeTotal: sw.ebayFeeTotal,
          shippingCost: sw.shippingCost,
          dbI: sw.dbI,
          dbII: sw.dbII,
          fixedCostShare: sw.fixedCostShare,
          avgPrice: sw.avgPrice,
          rank: sw.rank ?? null,
        };
      }
    }

    // Verkäufe NACH dem Fenster-Stand (der volle Billbee-Abruf schreibt die Fenster, der 10-Minuten-Abgleich und der eBay-Abruf nur
    // Einzelverkäufe): sonst steht "zuletzt heute" neben "30 T: —". Der Aufschlag zählt Stück und Umsatz, die übrigen Spalten bleiben auf dem Stand.
    for (const w of ["30", "90", "365", "all"] as SaleWindowKey[]) {
      // Hat der Artikel im Fenster keine Zeile (kein Verkauf zum Stand), gilt der Stand des letzten vollen Abrufs.
      const stand = article.saleWindows.filter((sw) => sw.window === w).reduce<Date | null>((m, sw) => (!m || sw.snapshotDate > m ? sw.snapshotDate : m), null) ?? globalStand;
      if (!stand) continue;
      const neu = (salesByArticle.get(article.id) ?? []).filter((x) => x.soldAt > stand);
      if (neu.length === 0) continue;
      const qty = neu.reduce((n, x) => n + x.qty, 0);
      const revenue = neu.reduce((n, x) => n + x.qty * x.unitPrice, 0);
      const cur = windows[w];
      if (cur) {
        cur.qty += qty;
        cur.revenue += revenue;
        cur.revenueNetto = (cur.revenueNetto ?? cur.revenue - revenue) + revenue;
        cur.avgPrice = cur.qty > 0 ? cur.revenue / cur.qty : 0;
      } else {
        windows[w] = { qty, revenue, revenueNetto: revenue, ek: 0, ebayFeeTotal: 0, shippingCost: 0, dbI: 0, dbII: 0, fixedCostShare: 0, avgPrice: revenue / qty, rank: null };
      }
    }

    // Einzelverkäufe sind die Wahrheit für die Zeiträume: zählt ein Fenster weniger Stück als die tatsächlich gebuchten Verkäufe darin
    // (Verkauf unter anderem Namen zugeordnet oder vor dem Stand des Abrufs ohne Fensterzeile), gelten die Einzelverkäufe.
    // Sonst steht "zuletzt vor 3 Tagen" neben "30 T: —".
    for (const [w, tage] of [["30", 30], ["90", 90], ["365", 365]] as [SaleWindowKey, number][]) {
      const im = (salesByArticle.get(article.id) ?? []).filter((x) => nowForPace.getTime() - x.soldAt.getTime() <= tage * 86_400_000);
      const qty = im.reduce((n, x) => n + x.qty, 0);
      if (qty === 0) continue;
      const cur = windows[w];
      if (cur && cur.qty >= qty) continue;
      const revenue = im.reduce((n, x) => n + x.qty * x.unitPrice, 0);
      windows[w] = cur
        ? { ...cur, qty, revenue, revenueNetto: Math.max(cur.revenueNetto ?? 0, revenue), avgPrice: revenue / qty }
        : { qty, revenue, revenueNetto: revenue, ek: 0, ebayFeeTotal: 0, shippingCost: 0, dbI: 0, dbII: 0, fixedCostShare: 0, avgPrice: revenue / qty, rank: null };
    }

    // Ein längeres Fenster enthält immer das kürzere: fehlt es (zum Beispiel weil der Artikel dort unter anderem Namen zugeordnet wurde)
    // oder zählt es weniger, gilt das kürzere. Sonst steht "nicht verkauft" neben einem Verkauf der letzten 30 Tage.
    // Die Korrektur bleibt, wird aber gemerkt (windowsFixed): sie überdeckt sonst stumm, dass Verkäufe unter einem anderen Namen gezählt wurden.
    const order: SaleWindowKey[] = ["30", "90", "365", "all"];
    let windowsFixed = false;
    for (let i = 1; i < order.length; i++) {
      const shorter = windows[order[i - 1]];
      const longer = windows[order[i]];
      if (shorter && (!longer || longer.qty < shorter.qty)) {
        windows[order[i]] = { ...shorter, rank: null };
        windowsFixed = true;
      }
    }

    const billbeeVk = article.currentVk !== null && article.currentVk > 0;
    const ebayFrisch = ebayPreisFrisch(article, nowForPace);

    return {
      articleId: article.id,
      nameRaw: article.nameRaw,
      setCode: article.setCode,
      packQty: article.packQty,
      stock: article.stock,
      // eBay ist die Wahrheit (Chris, 02.12.2026): ein Artikel, den der Kampagnenbericht als beendet führt, ist nicht aktiv, auch wenn Billbee ihn noch führt.
      // "active" bleibt der Billbee-Stamm (Nachbestellen, Kapital, Aufräumen hängen daran); eBay-Status steht getrennt in ebayActive.
      active: article.active,
      ebayActive: article.ebayActive,
      hidden: article.hidden,
      ebayEndedAt: article.ebayEndedAt,
      cardType: article.cardType,
      ebayListed: article.ebayPrice !== null,
      ebaySalePrice: article.ebayPrice !== null || article.ebayActive === true ? article.ebaySalePrice : null,
      delistMarkedAt: article.delistMarkedAt,
      lastSoldAt: lastSoldByArticle.get(article.id) ?? null,
      lastPriceChangeAt: lastPriceChangeByArticle.get(article.id) ?? null,
      // Verkaeufe seit der letzten Preisaenderung (letzte 12 Monate): Preisbeweis fuer den dynamischen VK
      salesSincePriceChange: ((): number | null => {
        const at = lastPriceChangeByArticle.get(article.id);
        if (!at) return null;
        return (salesByArticle.get(article.id) ?? []).filter((x) => x.soldAt > at).reduce((n, x) => n + x.qty, 0);
      })(),
      // Einzelverkaeufe der letzten 30 Tage mit Stueckpreis: frischer Nachfrage-Beweis fuer den heutigen VK
      recentSales: (salesByArticle.get(article.id) ?? []).filter((x) => nowForPace.getTime() - x.soldAt.getTime() <= 30 * 86_400_000),
      lastEkAt: lastEkAtByArticle.get(article.id) ?? null,
      // Mindestalter: erst aus der eBay-Nummer, sonst Tage seit der ersten Erfassung in LEC (Opus 14.11.). Unterschaetzt
      // alte Ladenhueter, solange die DB jung ist, erfindet aber kein Alter.
      // Echtes Einstelldatum aus dem Kampagnenbericht (Angebotsstart) vor der Schätzung über die Artikelnummern (Chris 03.12.: BETB „seit 43 Monaten“).
      listedDays:
        (article.ebayListedAt ? Math.max(0, Math.floor((Date.now() - article.ebayListedAt.getTime()) / 86_400_000)) : null) ??
        listedDaysAtLeast(listedIndex, article.ebayItemId ?? factItemByArticle.get(article.id) ?? null, firstSoldByArticle.get(article.id) ?? null) ??
        Math.max(0, Math.floor((Date.now() - article.createdAt.getTime()) / 86_400_000)),
      paceMonth: salesByArticle.has(article.id)
        ? verkaufstempoMonat(
            salesByArticle.get(article.id)!,
            bestandTage(article.stock, movesByArticle.get(article.id) ?? [], lastSoldByArticle.get(article.id) ?? null, nowForPace, 365, salesByArticle.get(article.id) ?? []),
            nowForPace
          )
        : null,
      minStock: article.minStock,
      desiredStock: article.desiredStock,
      reorderSnoozeUntil: article.reorderSnoozeUntil,
      discontinuedAt: article.discontinuedAt,
      reorderedAt: article.reorderedAt,
      reorderedQty: article.reorderedQty,
      trafficViews: article.trafficViews,
      trafficImpressions: article.trafficImpressions,
      trafficSold: article.trafficSold,
      trafficAt: article.trafficAt,
      trafficFrom: article.trafficFrom,
      organicClicks: article.organicClicks,
      organicImpressions: article.organicImpressions,
      organicSold: article.organicSold,
      // Eigene Verkäufe über denselben Zeitraum wie der Bericht (ab Berichtsbeginn bis heute: ein Verkauf nach dem Berichtstag zählt mit).
      ownSoldInReport: article.trafficFrom
        ? (salesByArticle.get(article.id) ?? []).filter((x) => x.soldAt.getTime() >= article.trafficFrom!.getTime() - 12 * 3_600_000).reduce((n, x) => n + x.qty, 0)
        : null,
      adImpressions: article.adImpressions,
      adClicks: article.adClicks,
      adSold: article.adSold,
      adRevenue: article.adRevenue,
      adFees: article.adFees,
      marketOverride: article.marketOverride,
      marketOverrideAt: article.marketOverrideAt,
      // Aktueller Preis direkt aus eBay (Abgleich angeboteAbgleich.ts, Chris 15.12.2026) hat Vorrang: Billbee übernimmt bei eBay geänderte
      // Preise nicht. Sonst gilt der VK aus Billbee; ein alter eBay-Preis ist nur Rückfall, wenn Billbee keinen hat.
      currentVk: ebayFrisch ? article.ebayPrice : billbeeVk ? article.currentVk : (article.ebayPrice ?? article.currentVk),
      vkSource: ebayFrisch ? "ebay" : billbeeVk ? "billbee" : article.ebayPrice !== null ? "ebay" : article.currentVk !== null ? "billbee" : null,
      vkAt: ebayFrisch || (!billbeeVk && article.ebayPrice !== null) ? article.ebayPriceAt : null,
      currentEk: article.currentEk,
      ebayItemId: article.ebayItemId ?? factItemByArticle.get(article.id) ?? null,
      ebayTitle: factTitleByArticle.get(article.id) ?? null,
      angebotErledigt: angebotErledigt[article.id] ?? null,
      codeNameEn: article.codeNameEn,
      codeNameDe: article.codeNameDe,
      codeHint: article.codeHint,
      // Marktwert des Artikels (7-Tage-Schnitt x Pack), null bei mehrdeutiger Seltenheit.
      latestMarketTrend: quote ? marketValueOf(quote, article.packQty, article.currentEk) : null,
      marketQuote: quote ?? null,
      windows,
      windowsFixed,
    };
  });

  // Artikel je Bestellung aus den echten Billbee-Verkaeufen (365 Tage); ersetzt den Standardwert, sobald genug Bestellungen vorliegen.
  const measured = orderStats(recentSales.filter((s) => s.soldAt >= new Date(nowForPace.getTime() - 365 * 86_400_000)));
  const measuredSettings: CostSettingsValues = measured.itemsPerOrder ? { ...costSettings, itemsPerOrder: measured.itemsPerOrder } : costSettings;
  // Artikel-Sicht ist vorausschauend: Preise, die jetzt gesetzt werden, gelten fuer Verkaeufe ab 2027 -> Regelbesteuerung (tax/regime.ts).
  const effectiveSettings = withUmsatzsteuer(measuredSettings, PREISKALKULATION_UST);
  return { aggregates: opts.includeHidden ? aggregates : aggregates.filter((a) => !a.hidden), allAggregates: aggregates, costSettings: effectiveSettings, promo };
}

/**
 * Speichert eine NEUE Kostensaetze-Version (KONZEPT §7.3/PAGES_CONCEPT §5):
 * kein Ueberschreiben -- die vorherige aktive Version wird deaktiviert
 * (`active=false`), die neue wird `active=true` mit hochgezaehlter `version`.
 */
export async function saveCostSettings(
  prisma: PrismaClient,
  values: CostSettingsValues
): Promise<CostSettingsValues & { id: string; version: number; active: boolean; createdAt: Date }> {
  // Kostensätze ändern jede Zeile: der gemeinsame Sortiment-Speicher rechnet danach frisch (ohne Import, sonst Kreisbezug).
  (globalThis as { __lecSortimentCache?: { veraltet(): void } }).__lecSortimentCache?.veraltet();
  const maxVersion = await prisma.costSettings.aggregate({ _max: { version: true } });
  const nextVersion = (maxVersion._max.version ?? 0) + 1;
  // `umsatzsteuer` (Laufzeit-Regel) und `adFeeRate` (Einstellung `ebayAds`) sind keine Prisma-Felder: nie in die Datenbank schreiben.
  const { umsatzsteuer: _umsatzsteuer, adFeeRate, ...stored } = values;
  void _umsatzsteuer;

  await prisma.costSettings.updateMany({ where: { active: true }, data: { active: false } });
  const row = await prisma.costSettings.create({ data: { ...stored, version: nextVersion, active: true } });
  return { ...row, adFeeRate };
}

export interface ImportBatchInfo {
  id: string;
  kind: string;
  window: string | null;
  windowFrom: Date | null;
  windowTo: Date | null;
  fileName: string | null;
  rowCount: number;
  matchedCount: number;
  unmatchedCount: number;
  createdAt: Date;
}

/** Letzte Import-Laeufe (Billbee-Fenster/eBay/Artikelstamm) fuer die Datenstand-Karte auf /einstellungen. */
export async function listRecentImportBatches(prisma: PrismaClient, limit = 20): Promise<ImportBatchInfo[]> {
  return prisma.importBatch.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

/** Laedt alle Artikel + Fenster-Snapshots aus der DB und baut das Dashboard-View-Model. */
export async function loadDashboardViewModel(prisma: PrismaClient): Promise<DashboardViewModel> {
  const { aggregates, allAggregates, costSettings, promo } = await loadArticleAggregates(prisma);
  return buildDashboardViewModel(aggregates, costSettings, allAggregates, promo);
}
