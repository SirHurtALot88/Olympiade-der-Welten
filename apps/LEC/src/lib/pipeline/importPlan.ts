import type { BillbeeImportResult, BillbeeRow } from "../importers/billbee";
import type { EbayImportResult } from "../importers/ebay";
import { matchBillbeeToEbay, type AliasMap } from "../matching/engine";
import { computeEbayFees, computeHk, computeShopVolume, ekNetto, fixedCostPerUnit, type ItemKind, type ShopVolume } from "../pricing/costEngine";
import { withUmsatzsteuer, type CostSettingsValues } from "../pricing/costSettings";
import { umsatzsteuerAm, ustAnteil, type Umsatzsteuer } from "../tax/regime";
import type { SaleWindowKey } from "../parsing/date";

/**
 * Reine Planungslogik fuer einen Import-Lauf: aus geparsten Billbee-Fenstern +
 * eBay-Report + bekannten Artikeln/Aliassen wird ein DB-unabhaengiger Plan
 * gebaut (Artikel-Katalog, Fenster-Snapshots inkl. neu berechnetem DB I/II,
 * Review-Liste fuer Ungematchtes). Die eigentlichen Prisma-Schreibvorgaenge
 * uebernimmt persist.ts — so bleibt diese Kernlogik ohne DB testbar.
 *
 * Bekannte Vereinfachung (v1): Der eBay-Report deckt einen eigenen Zeitraum ab
 * (im Beispiel 1. Jan - 15. Jul 2026), der nicht exakt mit den Billbee-Fenstern
 * (30/90/365/all) uebereinstimmt. Die eBay-Gebuehren werden daher pro Artikel
 * als Gebuehr/Stueck aus dem eBay-Report ermittelt und auf die Billbee-Fenster
 * per Stueckzahl umgelegt (statt eine exakte Fenster-Deckung anzunehmen).
 */

export interface ArticleIdentity {
  nameNormalized: string;
  nameRaw: string;
  setCode: string | null;
  packQty: number;
  isCard: boolean;
}

export interface PlannedSaleWindow {
  nameNormalized: string;
  window: SaleWindowKey;
  windowFrom: Date;
  windowTo: Date;
  qty: number;
  revenue: number;
  ek: number;
  margeBillbee: number;
  ebayFeeTotal: number;
  shippingCost: number;
  fixedCostShare: number;
  dbI: number;
  dbII: number;
  avgPrice: number;
}

export interface PlannedReviewItem {
  source: "billbee" | "ebay";
  nameRaw: string;
  nameNormalized: string;
  setCode: string | null;
  qty: number | null;
  revenue: number | null;
}

export interface ImportPlanStats {
  billbeeWindowsProcessed: number;
  billbeeTotalRows: number;
  ebayTotalRows: number;
  matchedArticles: number;
  unmatchedBillbeeArticles: number;
  unmatchedEbayListings: number;
  exactMatchRate: number;
}

export interface ImportPlan {
  articles: ArticleIdentity[];
  saleWindows: PlannedSaleWindow[];
  reviewItems: PlannedReviewItem[];
  /**
   * true, wenn dieser Import einen eBay-Report enthielt und das Matching
   * dadurch die Review-Liste neu bewertet hat. Nur dann darf persist.ts die
   * offene Review-Liste ersetzen -- ein reiner Billbee-Import (ohne eBay) hat
   * keine Match-Information und wuerde sonst die bestehenden Reviews grundlos
   * loeschen.
   */
  reviewListEvaluated: boolean;
  stats: ImportPlanStats;
}

export interface BuildImportPlanOptions {
  /**
   * Shopweite 365-Tage-Gesamtstueckzahl als Fallback fuer die Fixkosten-Umlage,
   * falls weder ein "365"- noch ein "all"-Fenster in diesem Import enthalten
   * ist (z. B. wenn nur ein einzelnes 30d-Fenster nachimportiert wird und die
   * Gesamtzahl aus einem frueheren Import in der DB bekannt ist).
   */
  knownShopUnits365d?: number;
  /** Standardmenge fuer den Cardmarket-Einkauf einer Einzelkarte, wenn unbekannt (Staffel-Schwelle 5 Stk). */
  defaultPurchaseQty?: number;
  aliases?: AliasMap;
  /**
   * eBay-Gebuehr je Stueck (nameNormalized -> EUR) aus frueheren Importen. Greift, wenn dieser
   * Lauf keinen eBay-Report mitbringt (z. B. Billbee-API), damit DB II die Gebuehren nicht verliert.
   */
  knownFeePerUnit?: Map<string, number>;
  /**
   * Steuer-Regel dieses Laufs. Standard: nach dem IMPORTDATUM (`umsatzsteuerAm(new Date())`), also ab den Importen im Januar 2027
   * Regelbesteuerung. Dann sind DB I/II netto: Umsatz nach USt, EK ohne Vorsteuer, eBay-Gebuehr (die echte Gebuehr aus dem Report ist
   * brutto) durch 1,19, Verpackung netto. `null` = Kleinunternehmer wie bisher (der Wert in `costSettings.umsatzsteuer` wird ignoriert).
   */
  umsatzsteuer?: Umsatzsteuer | null;
}

export function buildImportPlan(
  rawBillbeeResults: BillbeeImportResult[],
  ebayResult: EbayImportResult | null,
  costSettingsIn: CostSettingsValues,
  options: BuildImportPlanOptions = {}
): ImportPlan {
  // Regel nach Importdatum (nicht nach den uebergebenen Kostensaetzen): ab Januar 2027 rechnen DB I/II netto.
  const u = options.umsatzsteuer !== undefined ? options.umsatzsteuer : umsatzsteuerAm(new Date());
  const costSettings = withUmsatzsteuer(costSettingsIn, u);
  // Echte Gebuehren aus dem eBay-Report sind brutto (inkl. USt auf Gebuehren, Kleinunternehmer): bei Regel netto.
  const feeNetto = (fee: number) => (u ? fee / (1 + costSettings.ebayCommissionVat) : fee);
  const defaultPurchaseQty = options.defaultPurchaseQty ?? 3;
  const aliases = options.aliases ?? new Map<string, string>();

  // Genau EIN Billbee-Ergebnis je Fenster-Key behalten (30/90/365/all).
  // Hintergrund: Kommen mehrere Dateien mit demselben Fenster (z. B. ist
  // billbee-alltime.xlsx versehentlich ein 30d-Duplikat, KONZEPT §12.1),
  // wuerde sonst pro Artikel/Fenster mehr als ein Snapshot entstehen -- das
  // verletzt die Unique-Constraint beim Persistieren UND wuerde im Dashboard
  // doppelt zaehlen. Es gewinnt das Ergebnis mit dem spaetesten windowTo
  // (frischeste Daten), bei Gleichstand das zuletzt hochgeladene.
  const byWindow = new Map<SaleWindowKey, BillbeeImportResult>();
  for (const result of rawBillbeeResults) {
    const existing = byWindow.get(result.window);
    if (!existing || result.windowTo.getTime() >= existing.windowTo.getTime()) {
      byWindow.set(result.window, result);
    }
  }
  const billbeeResults = Array.from(byWindow.values());

  // Fixkosten (eBay-Shop/Billbee/Lexoffice/Verpackungslizenz) sind SHOPWEITE Jahresgebuehren,
  // keine Artikel-Fixkosten -- sie werden EINMAL durch die insgesamt im Shop
  // verkauften Stueck/365T geteilt (nicht je Artikel), sonst wuerden
  // Nischen-Artikel mit wenigen eigenen Verkaeufen faelschlich die komplette
  // Fixkostenlast allein tragen. Quelle: das "365"-Fenster dieses Imports,
  // sonst "all" als Naeherung, sonst options.knownShopUnits365d (z. B. aus
  // einem frueheren Import, wenn nur ein 30d/90d-Fenster neu importiert wird).
  const shopWindow: SaleWindowKey | undefined = billbeeResults.some((r) => r.window === "365")
    ? "365"
    : billbeeResults.some((r) => r.window === "all")
      ? "all"
      : undefined;
  // N (alle Stueck) und N_T (Stueck mit VK >= Einschreiben-Schwelle) kommen aus DERSELBEN
  // Zeilenmenge; sie speisen Fixkosten-Umlage UND den Einschreiben-Satz unter der Schwelle.
  // Ohne eigenes Fenster bleibt nur die bekannte Gesamtzahl -> N_T unbekannt (null), das
  // Einschreiben faellt dann auf den flachen Satz S*C/N zurueck.
  const shopVolume: ShopVolume =
    shopWindow !== undefined
      ? computeShopVolume(
          billbeeResults
            .filter((r) => r.window === shopWindow)
            .flatMap((r) => r.rows)
            .filter((r) => r.isCard)
            .map((r) => ({ qty: r.qty, avgPrice: r.qty > 0 ? r.revenue / r.qty : 0 })),
          costSettings
        )
      : { units365d: options.knownShopUnits365d ?? 0, unitsAtOrAboveThreshold: null };
  const totalShopUnits365d = shopVolume.units365d;
  const shopFixedCostPerUnit = fixedCostPerUnit(totalShopUnits365d, costSettings);

  // 1. Artikel-Katalog: union aller Billbee-Fenster, dedupliziert nach nameNormalized.
  //    "all"/"365" bevorzugt als Quelle der Identitaetsfelder (vollstaendigste Historie).
  const catalogByName = new Map<string, BillbeeRow>();
  const priorityOrder: SaleWindowKey[] = ["all", "365", "90", "30"];
  for (const windowKey of priorityOrder) {
    for (const result of billbeeResults.filter((r) => r.window === windowKey)) {
      for (const row of result.rows) {
        if (!catalogByName.has(row.nameNormalized)) {
          catalogByName.set(row.nameNormalized, row);
        }
      }
    }
  }
  // Falls ein Artikel nur in einem nicht priorisierten Fenster vorkommt (Rand-/Testfall).
  for (const result of billbeeResults) {
    for (const row of result.rows) {
      if (!catalogByName.has(row.nameNormalized)) {
        catalogByName.set(row.nameNormalized, row);
      }
    }
  }
  const catalogRows = Array.from(catalogByName.values());

  const articles: ArticleIdentity[] = catalogRows.map((row) => ({
    nameNormalized: row.nameNormalized,
    nameRaw: row.nameRaw,
    setCode: row.setCode,
    packQty: row.packQty,
    isCard: row.isCard,
  }));

  // 2. Matching Billbee-Katalog <-> eBay (einmalig ueber den gesamten Katalog).
  const ebayRows = ebayResult?.rows ?? [];
  const matchResult = matchBillbeeToEbay(catalogRows, ebayRows, aliases);

  const ebayFeePerUnitByName = new Map<string, number>();
  for (const pair of matchResult.matched) {
    const totalQty = pair.ebayRows.reduce((sum, r) => sum + r.qtySold, 0);
    const totalFees = pair.ebayRows.reduce((sum, r) => sum + r.totalSellingCosts, 0);
    ebayFeePerUnitByName.set(pair.billbee.nameNormalized, totalQty > 0 ? totalFees / totalQty : 0);
  }

  // Gebuehren-Rueckfall: Artikel, die in keinem eBay-Report standen, haben keine echte Gebuehr. Statt 0 (DB II
  // zu hoch) wird der effektive Gebuehrensatz AEHNLICHER Artikel angenommen (gleiches Preisband, aus den
  // echten Gebuehren), sonst der Gesamtsatz, sonst die Formel aus den Kostensaetzen.
  const feeFor = (name: string) => ebayFeePerUnitByName.get(name) ?? options.knownFeePerUnit?.get(name) ?? 0;
  const bandOf = (unitPrice: number) => (unitPrice < 5 ? 0 : unitPrice < 15 ? 1 : unitPrice < 40 ? 2 : 3);
  const bandFee = [0, 0, 0, 0];
  const bandRev = [0, 0, 0, 0];
  for (const result of billbeeResults) {
    if (result.window !== "365") continue; // ein Fenster, sonst zaehlen ueberlappende Verkaeufe doppelt
    for (const row of result.rows) {
      const fee = feeFor(row.nameNormalized);
      if (!row.isCard || !(fee > 0) || !(row.qty > 0) || !(row.revenue > 0)) continue;
      const b = bandOf(row.revenue / row.qty);
      bandFee[b] += fee * row.qty;
      bandRev[b] += row.revenue;
    }
  }
  const totalRate = bandRev.reduce((a, b) => a + b, 0) > 0 ? bandFee.reduce((a, b) => a + b, 0) / bandRev.reduce((a, b) => a + b, 0) : null;
  const estimateFee = (unitPrice: number): number => {
    const b = bandOf(unitPrice);
    if (bandRev[b] >= 300) return (bandFee[b] / bandRev[b]) * unitPrice; // genug Vergleichsumsatz im Preisband
    if (totalRate !== null) return totalRate * unitPrice;
    // Formel-Rueckfall rechnet mit Regel schon netto (computeEbayFees), die bandFee/totalRate-Zweige oben sind brutto und werden unten netto gemacht.
    return computeEbayFees(unitPrice, costSettings.adFeeRateGood, withUmsatzsteuer(costSettings, null)).total;
  };

  // 3. Fenster-Snapshots inkl. DB I / DB II serverseitig neu berechnen.
  const saleWindows: PlannedSaleWindow[] = [];
  for (const result of billbeeResults) {
    for (const row of result.rows) {
      if (!row.isCard) continue; // Privatverkaeufe fliessen nicht in die Karten-Analytics ein.

      const knownFee = feeFor(row.nameNormalized);
      const feePerUnitGross = knownFee > 0 ? knownFee : row.qty > 0 && row.revenue > 0 ? estimateFee(row.revenue / row.qty) : 0;
      const feePerUnit = feeNetto(feePerUnitGross);
      const ebayFeeTotal = feePerUnit * row.qty;

      const kind: ItemKind = row.packQty > 1 ? "pack" : "single";
      const hk = computeHk(
        {
          ek: 0, // EK ist in dbI bereits aus revenue-ek beruecksichtigt; hier nur variable Nebenkosten/Stueck.
          kind,
          purchaseQty: defaultPurchaseQty,
          packSize: row.packQty,
          fixedCostPerUnit: shopFixedCostPerUnit,
          // Einschreiben haengt am VK: Ø-VK der Zeile (Umsatz/Stueck) entscheidet ueber die Schwelle.
          vk: row.qty > 0 ? row.revenue / row.qty : null,
          shop: shopVolume,
        },
        costSettings
      );
      // DB II ist ein DECKUNGSBEITRAG: nur VARIABLE Nebenkosten, OHNE Fixkostenanteil
      // (KONZEPT: "DB II = DB I - variable Kosten"). Der Fixkostenanteil wird separat
      // als fixedCostShare gefuehrt; das Vollkosten-Ergebnis ist dbII - fixedCostShare.
      // Beides zu mischen hatte zwei Folgen: DB II war in Wahrheit schon ein
      // Vollkosten-Wert, und wer fixedCostShare zusaetzlich abzog, zaehlte doppelt.
      const variableCostPerUnit = hk.total - hk.ek - hk.fixedCostShare;
      const shippingCost = variableCostPerUnit * row.qty;

      // Mit Regel: Umsatz nach USt (19/119), EK ohne Vorsteuer auf den Rechnungsanteil (Billbee-EK ist brutto).
      const dbI = u ? row.revenue - row.revenue * ustAnteil(u) - ekNetto(row.ek, costSettings) : row.revenue - row.ek;
      const dbII = dbI - ebayFeeTotal - shippingCost;

      saleWindows.push({
        nameNormalized: row.nameNormalized,
        window: result.window,
        windowFrom: result.windowFrom,
        windowTo: result.windowTo,
        qty: row.qty,
        revenue: row.revenue,
        ek: row.ek,
        margeBillbee: row.marge,
        ebayFeeTotal,
        shippingCost,
        fixedCostShare: hk.fixedCostShare * row.qty,
        dbI,
        dbII,
        avgPrice: row.qty > 0 ? row.revenue / row.qty : 0,
      });
    }
  }

  // 4. Review-Liste + Match-Rate-Statistik: NUR im engsten verfuegbaren Fenster
  //    (bevorzugt "30", sonst "90"/"365"/"all") bewerten. Der eBay-Report deckt
  //    typischerweise nur einen aktuellen Zeitraum ab (siehe Vereinfachung oben);
  //    Artikel, die nur in aelteren "all"/"365"-Fenstern ohne aktuelle Verkaeufe
  //    stehen, koennen im eBay-Report schlicht nicht vorkommen — das ist keine
  //    Matching-Luecke, sondern erwartete Nicht-Ueberdeckung und soll die
  //    Review-Liste nicht mit historischem Ladenhueter-Rauschen fluten.
  const scopeWindow = (["30", "90", "365", "all"] as SaleWindowKey[]).find((w) =>
    billbeeResults.some((r) => r.window === w)
  );
  const scopeNames = new Set<string>();
  if (scopeWindow) {
    for (const result of billbeeResults.filter((r) => r.window === scopeWindow)) {
      for (const row of result.rows) {
        if (row.isCard) scopeNames.add(row.nameNormalized);
      }
    }
  }

  const reviewItems: PlannedReviewItem[] = [];
  if (ebayResult) {
    for (const row of matchResult.unmatchedBillbee) {
      if (!row.isCard) continue;
      if (!scopeNames.has(row.nameNormalized)) continue;
      reviewItems.push({
        source: "billbee",
        nameRaw: row.nameRaw,
        nameNormalized: row.nameNormalized,
        setCode: row.setCode,
        qty: row.qty,
        revenue: row.revenue,
      });
    }
    for (const row of matchResult.unmatchedEbay) {
      if (!row.isCard) continue;
      reviewItems.push({
        source: "ebay",
        nameRaw: row.titleRaw,
        nameNormalized: row.titleNormalized,
        setCode: row.setCode,
        qty: row.qtySold,
        revenue: row.totalRevenueGross,
      });
    }
  }

  const scopedMatchedCount = matchResult.matched.filter((pair) =>
    scopeNames.has(pair.billbee.nameNormalized)
  ).length;
  const scopedUnmatchedCount = matchResult.unmatchedBillbee.filter(
    (row) => row.isCard && scopeNames.has(row.nameNormalized)
  ).length;

  return {
    articles,
    saleWindows,
    reviewItems,
    reviewListEvaluated: ebayResult !== null,
    stats: {
      billbeeWindowsProcessed: billbeeResults.length,
      billbeeTotalRows: billbeeResults.reduce((sum, r) => sum + r.rows.length, 0),
      ebayTotalRows: ebayRows.length,
      matchedArticles: scopedMatchedCount,
      unmatchedBillbeeArticles: scopedUnmatchedCount,
      unmatchedEbayListings: matchResult.unmatchedEbay.filter((r) => r.isCard).length,
      exactMatchRate:
        scopeNames.size === 0 ? 0 : scopedMatchedCount / scopeNames.size,
    },
  };
}
