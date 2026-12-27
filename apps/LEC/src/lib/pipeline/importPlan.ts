import type { BillbeeImportResult, BillbeeRow } from "./rows";
import { computeEbayFees, computeHk, computeShopVolume, ekNetto, fixedCostPerUnit, type ItemKind, type ShopVolume } from "../pricing/costEngine";
import { withUmsatzsteuer, type CostSettingsValues } from "../pricing/costSettings";
import { REGEL_UST, umsatzsteuerAm, ustAnteil, type Umsatzsteuer } from "../tax/regime";
import type { SaleWindowKey } from "../parsing/date";

/**
 * Reine Planungslogik fuer einen Abruf: aus den Billbee-Fenstern (Verkaeufe je Artikel, `mapOrders`) wird ein DB-unabhaengiger Plan
 * gebaut (Artikel-Katalog, Fenster-Snapshots inkl. neu berechnetem DB I/II). Die eigentlichen Prisma-Schreibvorgaenge
 * uebernimmt persist.ts — so bleibt diese Kernlogik ohne DB testbar. Die Gebuehren je Fenster kommen aus den Einzelverkaeufen
 * (`windowFees`, gleiche Rechnung wie die Bestellseiten), sonst aus der Formel des Kostenkerns; den eBay-Verkaufsbericht (CSV) gibt es nicht mehr.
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
  /** Nettoumsatz: Umsatz abzueglich Umsatzsteuer fuer die Verkaeufe ab 01.01.2027 (bis dahin = revenue). Nenner fuer DB-Prozentwerte. */
  revenueNetto: number;
  /** Vom Käufer gezahlter Versand (brutto) der Verkäufe des Fensters; im Cockpit-Umsatz, nicht im Artikelumsatz. */
  versand: number;
  ek: number;
  margeBillbee: number;
  ebayFeeTotal: number;
  shippingCost: number;
  fixedCostShare: number;
  dbI: number;
  dbII: number;
  avgPrice: number;
}

export interface ImportPlanStats {
  billbeeWindowsProcessed: number;
  billbeeTotalRows: number;
}

export interface ImportPlan {
  articles: ArticleIdentity[];
  saleWindows: PlannedSaleWindow[];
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
  /**
   * eBay-Gebuehr (Provision + Anzeigen) je Fenster und Artikel (Fenster -> nameNormalized -> Summe EUR), im Kleinunternehmer-Brutto-Mass,
   * aus den einzelnen Verkaeufen gerechnet (`saleFees` im Kostenkern): Festbetrag je Bestellung, Aktion nach Bestelldatum, Anzeigensatz je
   * Angebot bzw. der globale Satz. Das ist dieselbe Rechnung wie auf den Bestellseiten. Ohne Eintrag (Artikel ohne Einzelverkauf)
   * rechnet die Formel des Kostenkerns (`computeEbayFees`, Festbetrag je Stueck = 0,45 / Artikel je Bestellung, globaler Anzeigensatz).
   */
  windowFees?: Map<SaleWindowKey, Map<string, number>>;
  /**
   * Steuer-Regel dieses Laufs als UEBERSCHREIBUNG (Tests, Sonderlaeufe). Standard (nicht gesetzt): JE VERKAUF nach dem Verkaufsdatum.
   * Zeilen mit `BillbeeRow.regel` (Billbee-API, Verkaeufe mit Datum) werden in den Teil bis 31.12.2026 (Kleinunternehmer, brutto) und
   * den Teil ab 01.01.2027 (Regelbesteuerung) geteilt und getrennt gerechnet; ein 365-Tage-Fenster im Februar 2027 belastet also nur
   * die Verkaeufe ab Januar mit 19 %. Zeilen ohne Verkaufsdaten (Datei-Import, Billbee-Auswertung je Artikel) folgen dem IMPORTDATUM
   * (`umsatzsteuerAm(new Date())`). Mit Regel sind DB I/II netto: Umsatz nach USt, EK ohne Vorsteuer, eBay-Gebuehr (die echte Gebuehr
   * aus dem Report ist brutto) durch 1,19, Verpackung netto. `null` = Kleinunternehmer fuer alles (der Wert in `costSettings.umsatzsteuer`
   * wird ignoriert); eine gesetzte Regel gilt fuer alle Zeilen.
   */
  umsatzsteuer?: Umsatzsteuer | null;
  /**
   * Vom Käufer gezahlter Versand je Fenster und Artikel (brutto), getrennt nach Steuer-Regel des Verkaufsdatums: `klein` vor 2027,
   * `regel` ab 2027. Geht in Nettoumsatz und DB I/II als Einnahme ein; das Porto bleibt in den variablen Kosten. Ohne Eintrag: 0.
   */
  windowShipping?: Map<SaleWindowKey, Map<string, { klein: number; regel: number }>>;
}

interface SteuerTeil {
  /** Regel dieses Teils (null = Kleinunternehmer, brutto). */
  u: Umsatzsteuer | null;
  qty: number;
  revenue: number;
  ek: number;
}

/**
 * Teilt eine Billbee-Zeile nach Steuer-Regel. Mit Ueberschreibung oder ohne Verkaufsdaten (`row.regel` fehlt): ein Teil mit der
 * Import-Regel. Sonst bis 31.12.2026 (Rest der Zeile, Kleinunternehmer) und ab 01.01.2027 (`row.regel`, Regelbesteuerung).
 * Die Teile summieren sich exakt auf Menge, Umsatz und EK der Zeile; leere Teile entfallen.
 */
export function steuerTeile(row: BillbeeRow, ueberschreibung: Umsatzsteuer | null | undefined, importRegel: Umsatzsteuer | null): SteuerTeil[] {
  const r = row.regel;
  const ganz = (u: Umsatzsteuer | null): SteuerTeil[] => [{ u, qty: row.qty, revenue: row.revenue, ek: row.ek }];
  if (ueberschreibung !== undefined || !r) return ganz(importRegel);
  if (!(r.qty > 0)) return ganz(null); // Verkaeufe mit Datum, alle vor 2027
  const rest = { qty: row.qty - r.qty, revenue: row.revenue - r.revenue, ek: row.ek - r.ek };
  if (!(rest.qty > 1e-9)) return ganz(REGEL_UST); // alle ab 2027
  return [
    { u: null, ...rest },
    { u: REGEL_UST, qty: r.qty, revenue: r.revenue, ek: r.ek },
  ];
}

export function buildImportPlan(
  rawBillbeeResults: BillbeeImportResult[],
  costSettingsIn: CostSettingsValues,
  options: BuildImportPlanOptions = {}
): ImportPlan {
  // Regel je Verkauf (nicht nach den uebergebenen Kostensaetzen): `ueberschreibung` setzt sie fuer alles, sonst Verkaufsdatum
  // (Zeilen mit `regel`) bzw. Importdatum (Zeilen ohne Verkaufsdaten). Kostensaetze und Fixkosten-Umlage je Regel getrennt.
  const ueberschreibung = options.umsatzsteuer;
  const importRegel = ueberschreibung !== undefined ? ueberschreibung : umsatzsteuerAm(new Date());
  const costSettingsKlein = withUmsatzsteuer(costSettingsIn, null);
  const costSettingsRegel = withUmsatzsteuer(costSettingsIn, REGEL_UST);
  const settingsFor = (u: Umsatzsteuer | null) => (u ? withUmsatzsteuer(costSettingsIn, u) : costSettingsKlein);
  // Fuer Schwellen (Einschreiben ab VK) und den Gebuehren-Rueckfall genuegt ein Satz; beide sind von der Regel unabhaengig.
  const costSettings = costSettingsKlein;
  const defaultPurchaseQty = options.defaultPurchaseQty ?? 3;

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
  const fixedPerUnitKlein = fixedCostPerUnit(totalShopUnits365d, costSettingsKlein);
  const fixedPerUnitRegel = fixedCostPerUnit(totalShopUnits365d, costSettingsRegel);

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

  // 2. Gebuehr je Stueck, wenn zu einem Artikel keine Einzelverkaeufe vorliegen: Formel des Kostenkerns, brutto (Kleinunternehmer);
  //    die Regel-Teile werden unten /1,19 genommen.
  const estimateFee = (unitPrice: number): number => computeEbayFees(unitPrice, costSettings.adFeeRate, withUmsatzsteuer(costSettings, null)).total;

  // 3. Fenster-Snapshots inkl. DB I / DB II serverseitig neu berechnen. Eine Zeile wird je Steuer-Regel in Teile geteilt
  //    (Verkaeufe bis 31.12.2026 / ab 01.01.2027), jeder Teil mit seiner Regel gerechnet, die Teile addiert.
  const saleWindows: PlannedSaleWindow[] = [];
  for (const result of billbeeResults) {
    for (const row of result.rows) {
      if (!row.isCard) continue; // Privatverkaeufe fliessen nicht in die Karten-Analytics ein.

      const salesFee = options.windowFees?.get(result.window)?.get(row.nameNormalized);
      const feePerUnitGross =
        salesFee !== undefined && row.qty > 0 ? salesFee / row.qty : row.qty > 0 && row.revenue > 0 ? estimateFee(row.revenue / row.qty) : 0;
      const kind: ItemKind = row.packQty > 1 ? "pack" : "single";

      let ebayFeeTotal = 0;
      let shippingCost = 0;
      let fixedCostShare = 0;
      let dbI = 0;
      let revenueNetto = 0;
      // Versand des Käufers (Einnahme): je Steuer-Teil nach Verkaufsdatum; ohne Verkaufsdaten bzw. mit Überschreibung gilt der Gesamtbetrag einheitlich.
      const versand = options.windowShipping?.get(result.window)?.get(row.nameNormalized);
      const geteilt = row.regel !== undefined && ueberschreibung === undefined;
      const versandGesamt = versand ? versand.klein + versand.regel : 0;
      for (const t of steuerTeile(row, ueberschreibung, importRegel)) {
        const u = t.u;
        const settings = settingsFor(u);
        const versandBrutto = !versand ? 0 : geteilt ? (u ? versand.regel : versand.klein) : versand.klein + versand.regel;
        const versandNetto = u ? versandBrutto - versandBrutto * ustAnteil(u) : versandBrutto;
        // Die Gebuehr ist im Kleinunternehmer-Mass brutto (inkl. USt auf Gebuehren): bei Regel netto.
        const feePerUnit = u ? feePerUnitGross / (1 + settings.ebayCommissionVat) : feePerUnitGross;
        const hk = computeHk(
          {
            ek: 0, // EK ist in dbI bereits aus revenue-ek beruecksichtigt; hier nur variable Nebenkosten/Stueck.
            kind,
            purchaseQty: defaultPurchaseQty,
            packSize: row.packQty,
            fixedCostPerUnit: u ? fixedPerUnitRegel : fixedPerUnitKlein,
            // Einschreiben haengt am VK: Ø-VK des Teils (Umsatz/Stueck) entscheidet ueber die Schwelle.
            vk: t.qty > 0 ? t.revenue / t.qty : null,
            shop: shopVolume,
          },
          settings
        );
        // DB II ist ein DECKUNGSBEITRAG: nur VARIABLE Nebenkosten, OHNE Fixkostenanteil
        // (KONZEPT: "DB II = DB I - variable Kosten"). Der Fixkostenanteil wird separat
        // als fixedCostShare gefuehrt; das Vollkosten-Ergebnis ist dbII - fixedCostShare.
        // Beides zu mischen hatte zwei Folgen: DB II war in Wahrheit schon ein
        // Vollkosten-Wert, und wer fixedCostShare zusaetzlich abzog, zaehlte doppelt.
        const variableCostPerUnit = hk.total - hk.ek - hk.fixedCostShare;
        ebayFeeTotal += feePerUnit * t.qty;
        shippingCost += variableCostPerUnit * t.qty;
        fixedCostShare += hk.fixedCostShare * t.qty;
        // Mit Regel: Umsatz nach USt (19/119), EK ohne Vorsteuer auf den Rechnungsanteil (Billbee-EK ist brutto).
        revenueNetto += (u ? t.revenue - t.revenue * ustAnteil(u) : t.revenue) + versandNetto;
        dbI += (u ? t.revenue - t.revenue * ustAnteil(u) - ekNetto(t.ek, settings) : t.revenue - t.ek) + versandNetto;
      }
      const dbII = dbI - ebayFeeTotal - shippingCost;

      saleWindows.push({
        nameNormalized: row.nameNormalized,
        window: result.window,
        windowFrom: result.windowFrom,
        windowTo: result.windowTo,
        qty: row.qty,
        revenue: row.revenue,
        revenueNetto,
        versand: versandGesamt,
        ek: row.ek,
        margeBillbee: row.marge,
        ebayFeeTotal,
        shippingCost,
        fixedCostShare,
        dbI,
        dbII,
        avgPrice: row.qty > 0 ? row.revenue / row.qty : 0,
      });
    }
  }

  return {
    articles,
    saleWindows,
    stats: {
      billbeeWindowsProcessed: billbeeResults.length,
      billbeeTotalRows: billbeeResults.reduce((sum, r) => sum + r.rows.length, 0),
    },
  };
}
