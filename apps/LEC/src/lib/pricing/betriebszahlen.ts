import { computeEbayFees } from "./costEngine";
import { withUmsatzsteuer, type CostSettingsValues } from "./costSettings";
import { PREISKALKULATION_UST, ustAnteil, type Umsatzsteuer } from "../tax/regime";

/**
 * Betriebszahlen je Jahr, von Chris genannt (Billbee-Bericht "Verkaeufe pro Tag", eBay "Pruefen Sie Ihren Umsatz", Lexoffice-Belege).
 * Quelle und Rechenweg: docs/enterich-cards/BETRIEBSZAHLEN.md. Zahlen mit `derived: true` sind aus Veraenderungsraten zurueckgerechnet.
 * Keine Datenbank: Chris pflegt diese Werte hier (neues Jahr = neue Zeile).
 */
export interface YearFacts {
  year: number;
  /** Teiljahr: bis zu diesem Datum (Text). */
  partialUntil?: string;
  purchaseOrders: number | null;
  purchaseSum: number | null;
  /** Zeitraum, bis zu dem die Einkaufszahlen reichen, wenn kuerzer als der Umsatz (Text). */
  purchaseUntil?: string;
  salesOrders: number | null;
  revenueBillbee: number | null;
  revenueEbay: number | null;
  /** Umsatz auf den Zeitraum der Einkaufszahlen gekuerzt (nur Teiljahr), Basis der Einkaufsquote. */
  revenueForPurchaseQuote?: number;
  pieces: number | null;
  ebayCosts: number | null;
  packagingShipping: number | null;
  /** Stichtag der Verpackungs-/Versandkosten, wenn er vor dem Ende des Verkaufszeitraums liegt (Text). */
  packagingUntil?: string;
  /** Bestellungen auf den Stichtag der Verpackungs-/Versandkosten gekuerzt: Nenner je Bestellung, damit Zaehler und Nenner denselben Zeitraum haben. */
  salesOrdersForPackaging?: number;
  /** Umsatz auf den Stichtag der Verpackungs-/Versandkosten gekuerzt: Nenner der Quote. */
  revenueForPackagingQuote?: number;
  derived?: boolean;
}

export const YEAR_FACTS: YearFacts[] = [
  { year: 2022, purchaseOrders: null, purchaseSum: null, salesOrders: 2244, revenueBillbee: 17945.38, revenueEbay: null, pieces: null, ebayCosts: null, packagingShipping: null },
  { year: 2023, purchaseOrders: 935, purchaseSum: 7934, salesOrders: 2147, revenueBillbee: 19038.05, revenueEbay: 19660, pieces: 3117, ebayCosts: null, packagingShipping: 2757, derived: true },
  { year: 2024, purchaseOrders: 1366, purchaseSum: 11866, salesOrders: 2528, revenueBillbee: 26263.97, revenueEbay: 27630.02, pieces: 3828, ebayCosts: 8694.68, packagingShipping: 3327 },
  { year: 2025, purchaseOrders: 968, purchaseSum: 8656, salesOrders: 1944, revenueBillbee: 23093.02, revenueEbay: 24135.12, pieces: 3055, ebayCosts: 7993.22, packagingShipping: 2870 },
  {
    year: 2026,
    partialUntil: "14.11.",
    purchaseOrders: 753,
    purchaseSum: 8061,
    purchaseUntil: "31.10.",
    salesOrders: 1658,
    revenueBillbee: 22029.21,
    revenueEbay: 23448.7,
    revenueForPurchaseQuote: (23448.7 * 304) / 318,
    pieces: 2481,
    ebayCosts: null,
    // Lexoffice "Verpackung und Transport": 19 Buchungen 14.01. bis 14.10.2026 = 2.344,02 €. Die 65 € Taschen vom 14.11. stehen NICHT mehr drin, weil
    // Verkaeufe und Umsatz bis 14.11. laufen: Zaehler und Nenner enden am selben Stichtag 14.10. (287 von 318 Verkaufstagen). Ergebnis: 1,57 € je
    // Bestellung (inkl. Ausland/Tracking) und 11,1 % vom Umsatz. Chris' "ca. 1,51 €" und "ca. 10,7 %" in BETRIEBSZAHLEN.md sind Jahreshochrechnungen
    // (2.880 € / 1.900 Bestellungen) und damit eine andere Basis.
    packagingShipping: 2344.02,
    packagingUntil: "14.10.",
    salesOrdersForPackaging: (1658 * 287) / 318,
    revenueForPackagingQuote: (23448.7 * 287) / 318,
  },
];

export interface YearMetrics {
  year: number;
  /** Ø Warenkorb: Billbee-Umsatz je Bestellung. */
  basket: number | null;
  /** Artikel je Verkaufsbestellung (Stueck eBay / Bestellungen Billbee). */
  itemsPerOrder: number | null;
  /** Ø Einkaufsbestellung in EUR. */
  purchaseAvg: number | null;
  /** Einkauf in % vom Umsatz (Einkaeufe sind nicht Wareneinsatz: Lageraufbau/-abbau verzerrt einzelne Jahre). */
  purchaseQuote: number | null;
  /** Verpackung + Versand je Verkaufsbestellung. */
  packagingPerOrder: number | null;
  /** Verpackung + Versand in % vom Umsatz. */
  packagingQuote: number | null;
  /** Grober Rest: eBay-Umsatz - eBay-Verkaufskosten - Einkaeufe - Verpackung/Versand (ohne uebrige Fixkosten, Lager). Nur wo alle Zahlen vorliegen. */
  rest: number | null;
}

const div = (a: number | null, b: number | null): number | null => (a !== null && b !== null && b > 0 ? a / b : null);

export function yearMetrics(f: YearFacts): YearMetrics {
  const rest =
    f.revenueEbay !== null && f.ebayCosts !== null && f.purchaseSum !== null && f.packagingShipping !== null
      ? f.revenueEbay - f.ebayCosts - f.purchaseSum - f.packagingShipping
      : null;
  return {
    year: f.year,
    basket: div(f.revenueBillbee, f.salesOrders),
    itemsPerOrder: div(f.pieces, f.salesOrders),
    purchaseAvg: div(f.purchaseSum, f.purchaseOrders),
    purchaseQuote: div(f.purchaseSum, f.revenueForPurchaseQuote ?? f.revenueEbay),
    packagingPerOrder: div(f.packagingShipping, f.salesOrdersForPackaging ?? f.salesOrders),
    packagingQuote: div(f.packagingShipping, f.revenueForPackagingQuote ?? f.revenueEbay),
    rest,
  };
}

export interface YearNetto {
  year: number;
  /** eBay-Umsatz ohne Umsatzsteuer (so, als haette das Jahr schon unter Regelbesteuerung gelegen). */
  revenueNetto: number | null;
  /** eBay-Verkaufskosten ohne Vorsteuer (die Gebuehren stehen in der eBay-Rechnung mit 19 %). */
  ebayCostsNetto: number | null;
  /** Einkaufssumme ohne Vorsteuer (nur der Anteil mit Rechnung und ausgewiesener USt). */
  purchaseNetto: number | null;
  /** Rest nach Kosten wie oben, aber netto. Verpackung und Versand bleiben unveraendert (Porto hat keine USt, Taschen sind nicht getrennt erfasst: vorsichtig). */
  restNetto: number | null;
}

/**
 * Netto-Sicht der Jahreszahlen "ab 2027": dieselben Zahlen, als haette Chris schon damals Regelbesteuerung gehabt (Umsatz /1,19, Gebuehren
 * /1,19, Einkauf ohne Vorsteuer auf den Rechnungsanteil). Die Brutto-Zahlen bleiben die Zahlen der eBay-Rechnung; diese Sicht ist ein
 * Rechenbeispiel zum Planen. Ohne Regel (`null`) gibt es keine Netto-Sicht.
 */
export function yearNetto(f: YearFacts, u: Umsatzsteuer | null = PREISKALKULATION_UST): YearNetto | null {
  if (!u) return null;
  const a = ustAnteil(u);
  const revenueNetto = f.revenueEbay !== null ? f.revenueEbay * (1 - a) : null;
  const ebayCostsNetto = f.ebayCosts !== null ? f.ebayCosts * (1 - a) : null;
  const purchaseNetto = f.purchaseSum !== null ? f.purchaseSum * (1 - u.ekMitRechnung * a) : null;
  const restNetto =
    revenueNetto !== null && ebayCostsNetto !== null && purchaseNetto !== null && f.packagingShipping !== null
      ? revenueNetto - ebayCostsNetto - purchaseNetto - f.packagingShipping
      : null;
  return { year: f.year, revenueNetto, ebayCostsNetto, purchaseNetto, restNetto };
}

export interface FeeYearCheck {
  year: number;
  revenue: number;
  orders: number;
  /** Provision + Anzeigen + Fixgebuehr je Bestellung laut Kostenmodell. */
  modelFees: number;
  shopFee: number;
  modelTotal: number;
  actual: number;
  /** Modell inkl. Shop-Abo minus eBay-Wert (EUR). */
  diff: number;
  /** Dasselbe Modell netto (Regelbesteuerung ab 2027, ohne Vorsteuer), null ohne Regel. Zum Planen, nicht zum Abgleich mit eBay. */
  modelTotalNetto: number | null;
}

/**
 * eBay-Verkaufskosten laut eBay-Jahresbericht gegen das Kostenmodell: Provision und Anzeigen auf den Umsatz, Fixgebuehr je Bestellung, plus
 * Shop-Abo (die eBay-Verkaufskosten enthalten es). Ein Wert zur Plausibilitaet, kein Ersatz fuer den Satz je Artikel: eBay und EUER weichen durch
 * Verschiebungen und Privatverkaeufe voneinander ab.
 */
export function feeYearChecks(facts: YearFacts[], settings: CostSettingsValues): FeeYearCheck[] {
  const out: FeeYearCheck[] = [];
  for (const f of facts) {
    if (f.revenueEbay === null || f.ebayCosts === null || f.salesOrders === null) continue;
    // Provision/Anzeigen als Anteil vom Umsatz, Fixgebuehr je Bestellung: computeEbayFees mit Mittelwert-Preis je BESTELLUNG (also der ganze Festbetrag).
    const basket = f.revenueEbay / f.salesOrders;
    // Die Jahresberichte sind brutto (Kleinunternehmer bis 2026): Vergleich bewusst im Brutto-Modell, auch mit Umsatzsteuer-Regel in `settings`.
    const perOrder = computeEbayFees(basket, settings.adFeeRate, withUmsatzsteuer(settings, null), { itemsPerOrder: 1 }).total;
    const modelFees = perOrder * f.salesOrders;
    const shopFee = settings.fixedYearlyEbayShop;
    const modelTotal = modelFees + shopFee;
    const regel = PREISKALKULATION_UST;
    const modelTotalNetto = regel
      ? computeEbayFees(basket, settings.adFeeRate, withUmsatzsteuer(settings, regel), { itemsPerOrder: 1 }).total * f.salesOrders + shopFee / (1 + regel.satz)
      : null;
    out.push({ year: f.year, revenue: f.revenueEbay, orders: f.salesOrders, modelFees, shopFee, modelTotal, actual: f.ebayCosts, diff: modelTotal - f.ebayCosts, modelTotalNetto });
  }
  return out;
}
