import { withUmsatzsteuer, type CostSettingsValues } from "../pricing/costSettings";
import { buyShippingShare, ekNetto, packagingPerUnit, type ShopVolume } from "../pricing/costEngine";
import { orderFee, promoApplies, DEFAULT_EBAY_PROMO, type EbayPromo } from "../pricing/ebayFees";
import { umsatzsteuerAm, ustAnteil } from "../tax/regime";

/** Gebuehrenaktion und Orders-Gebuehr stehen im Kostenkern (`pricing/ebayFees.ts`); hier nur weitergereicht, damit die Bestellseiten ihre Importe behalten. */
export { orderFee, promoApplies, DEFAULT_EBAY_PROMO };
export type { EbayPromo };

/**
 * Steuer-Regel je Bestellung: nach dem BESTELLDATUM (`placedAt`, Berliner Tag), unabhaengig von `settings.umsatzsteuer`. Bis 31.12.2026
 * Kleinunternehmer (alles brutto wie bisher), ab 01.01.2027 Regelbesteuerung: 19 % USt auf Artikel UND Kaeufer-Versand, Gebuehren,
 * Anzeigen und Verpackung netto (Vorsteuer), EK netto um die Vorsteuer des Rechnungsanteils, Porto unveraendert; die Marge bezieht
 * sich auf den Nettoumsatz.
 *
 * Bewertung einer Bestellung (Chris, 28.11.): Gewinn der GANZEN Bestellung nach eBay-Gebuehr, Porto und Verpackung, in Sternen.
 * Schwellen vom 28.11. bestaetigt: ab 6 EUR fuenf Sterne, ab 4 vier, ab 2 drei, ab 0,50 zwei, darunter ein Stern, unter 0 Verlust.
 * Reine Rechnung ohne Datenbank, damit sie getestet und ueberall gleich benutzt werden kann.
 */

/**
 * Porto je Bestellung (Chris, 28.11.): Inland kleine Bestellungen als Standardbrief (95 Cent), ab einem Warenkorb von 30 € Einschreiben Einwurf
 * plus 110er Briefmarke (zu 99 %); Ausland Brief kompakt international plus Tracking.
 */
export interface OrderShippingSettings {
  /** Inland unter der Schwelle: Standardbrief, EUR. */
  domesticLetter: number;
  /** Inland unter der Schwelle: groesserer Brief bei mehr Karten (Chris: "0,95 ueberwiegend oder 1,10"), EUR. */
  domesticLetterHigh: number;
  /** Anteil der kleinen Inland-Sendungen mit dem groesseren Brief (0..1), Vorgabe 15 % (aus den Kostensaetzen). */
  domesticHighShare: number;
  /** Ab diesem Warenkorb (EUR) geht Inland mit Einschreiben raus. */
  domesticRegisteredFrom: number;
  /** Briefmarke Inland (110er) bei Einschreiben, EUR. */
  domesticStamp: number;
  /** Einschreiben Einwurf, EUR. */
  domesticRegistered: number;
  /** @deprecated Ohne Wirkung: jedes Einschreiben zahlt den vollen Einwurf (Chris, 21.12.). */
  domesticRegisteredShare: number;
  /** Brief kompakt international, EUR. */
  foreignLetter: number;
  /** Tracking fuer Auslandssendungen, EUR. */
  foreignTracking: number;
  /** Versand, den Auslandskaeufer zahlen, falls Billbee keinen Wert liefert (6,99 oder 9,99), EUR. */
  foreignBuyerPays: number;
  /** Ausland (EU und Schweiz) unter diesem Artikelwert (EUR) geht ohne Tracking nur mit der 180er Marke raus (Chris, 02.12.), ausser nach Malta. */
  foreignUntrackedBelow: number;
}

export const DEFAULT_ORDER_SHIPPING: OrderShippingSettings = {
  domesticLetter: 0.95,
  domesticLetterHigh: 1.1,
  domesticHighShare: 0.15,
  domesticRegisteredFrom: 30,
  domesticStamp: 1.1,
  domesticRegistered: 2.35,
  domesticRegisteredShare: 0.99,
  foreignLetter: 1.8,
  foreignTracking: 3.5,
  foreignBuyerPays: 6.99,
  foreignUntrackedBelow: 20,
};

export interface RatingItem {
  qty: number;
  /** Verkaufspreis je Stueck, brutto. */
  unitPrice: number;
  /** Einkaufspreis je Stueck; null/0 = unbekannt. */
  ek: number | null;
  /** Effektiver Anzeigensatz dieses Angebots (Anteil, `effectiveAdRate` aus dem Satz je Angebot); ohne Angabe der Satz der Bestellung. */
  adRate?: number | null;
  /** Ersatz, wenn der EK fehlt: Marktwert je Artikel (Nachkauf zum Marktwert). Dann gilt der Gewinn als Naeherung. */
  ekEstimate?: number | null;
  /** EK von Hand gesetzt: zaehlt auch mit 0 (zum Beispiel Karte aus dem Display) als bekannt. */
  manual?: boolean;
  /**
   * Stücke dieser Position aus dem § 25a-Topf (ab 2027, laut Zuteilung der Lose, `OrderTax.lots`). Fehlt die Angabe bei allen Positionen
   * (Bestellung vor 2027 oder noch nicht zugeteilt), rechnet die Bestellung wie bisher pauschal; die Rest-Stücke der Position sind 19 %.
   */
  stk25a?: number;
}

export interface OrderRatingInput {
  items: RatingItem[];
  settings: CostSettingsValues;
  shop: ShopVolume | null;
  /** Zeitpunkt der Bestellung: nach dem Ende der Aktion gelten die normalen Gebuehren. */
  placedAt: Date;
  promo?: EbayPromo | null;
  /**
   * Anzeigengebuehr (Basis-Anzeigen) als Satz auf den Verkaufspreis, netto. Ohne Angabe der EINE globale Satz `settings.adFeeRate`
   * (Vorgabe 9,2 %); je Position geht ein Satz je Angebot (`RatingItem.adRate`) vor. 0 = keine Anzeigen.
   */
  adRate?: number | null;
  /** Porto-Einstellungen, Standard siehe DEFAULT_ORDER_SHIPPING. */
  shipping?: OrderShippingSettings | null;
  /** Lieferland (ISO2); null/leer = Inland. */
  country?: string | null;
  /** Versand, den der Kaeufer gezahlt hat (brutto); null = unbekannt. */
  shippingPaid?: number | null;
}

/** Eine Position der Rechnung: Umsatz, EK, anteilige Kosten und Gewinn (EUR, auf Cent). */
export interface OrderLineRating {
  revenue: number;
  ek: number;
  /** Anteil an Gebuehr, Anzeigen, Porto und Verpackung, abzueglich Versand vom Kaeufer. */
  cost: number;
  profit: number;
  /** Anteil der Umsatzsteuer der Bestellung (steckt schon in `cost`), damit DB I der Position = Umsatz − Umsatzsteuer − Einkauf ist. */
  ust?: number;
}

export type StarCount = 1 | 2 | 3 | 4 | 5;

export interface OrderRating {
  /** Jede Position hat einen Einkaufspreis (echt oder nach Marktwert geschaetzt). Sonst gibt es keine Sterne und keinen Gewinn. */
  complete: boolean;
  /** Mindestens ein EK ist nach dem Marktwert geschaetzt: Gewinn und Sterne sind eine Naeherung. */
  ekEstimated: boolean;
  units: number;
  revenue: number;
  /** Einkauf; bei Regelbesteuerung netto (ohne Vorsteuer auf den Rechnungsanteil). */
  ek: number;
  /** eBay-Gebuehr: brutto bei Kleinunternehmer, netto bei Regelbesteuerung. */
  fee: number;
  /** Anzeigengebuehr (Kleinunternehmer: brutto, mit Umsatzsteuer-Aufschlag; Regelbesteuerung: netto), geschaetzt aus dem Durchschnittssatz. */
  adFee: number;
  /** Umsatzsteuer auf Artikel und Kaeufer-Versand; 0 bei Kleinunternehmer. */
  ust: number;
  /** Steuer-Regel am Bestelldatum: Kleinunternehmer ("klein") oder Regelbesteuerung ("regel"). */
  vatRegime: "klein" | "regel";
  /**
   * Steuertopf der Bestellung ab 2027: "regel" = alles 19 %, "25a" = nur Differenzbesteuerung (Umsatzsteuer nur auf die Marge, Einkauf voll ohne
   * Vorsteuer), "gemischt" = beides je Position; null = pauschal gerechnet (Bestellung vor 2027 oder ohne Zuteilung).
   */
  topf: "regel" | "25a" | "gemischt" | null;
  /** Porto + Verpackung zusammen (Verpackung bei Regelbesteuerung netto). */
  shippingPackaging: number;
  /** Einkaufs-Versand anteilig (Einkaufsbestellungen x 1,15 € / verkaufte Stueck x Stueck der Bestellung), ohne Umsatzsteuer; wie im Sortiment. */
  buyShipping: number;
  /** Versand, den der Kaeufer zahlt (Einnahme), 0 wenn keiner. */
  shippingIncome: number;
  /** Auslandsbestellung. */
  foreign: boolean;
  /** Auslandsbestellung mit Tracking (sonst nur die 180er Marke); im Inland false. */
  tracked: boolean;
  /** Inland mit Einschreiben + Marke (ab dem Warenkorb-Schwellwert), sonst Standardbrief; im Ausland false. */
  registered: boolean;
  /**
   * Die Rechnung je Position (gleiche Reihenfolge wie `items`), null bei unvollstaendiger Bestellung. Gebuehr, Anzeigen, Porto und Verpackung
   * (abzueglich des Kaeufer-Versands) sind nach Umsatzanteil verteilt; die Summe der Positionen ergibt die Rechnung (`profit`).
   */
  lines: OrderLineRating[] | null;
  postage: number;
  packaging: number;
  /** Gewinn nach allen Posten, null bei unvollstaendiger Bestellung. */
  profit: number | null;
  marginPct: number | null;
  stars: StarCount | null;
  loss: boolean;
  feeKind: "aktion" | "normal";
  /** Kurzer Hinweis, wenn etwas auffaellt (Porto frisst den Gewinn, EK fehlt). */
  hint: string | null;
}

/** eBay-Käuferversand ins Ausland: Grundsatz plus 0,25 € je weiterem Artikel (Chris, 02.01.2027). */
export const VERSAND_JE_WEITEREM_ARTIKEL = 0.25;
/** Höchster Grundsatz im Ausland (9,99 €); mehr als Grundsatz + 0,25 € je weiterem Artikel kann ein Käufer nicht gezahlt haben. */
const VERSAND_GRUNDSATZ_MAX = 9.99;

/**
 * Glaubwürdiger Käuferversand? Bei mehreren Artikeln darf er höchstens 9,99 € + 0,25 € je weiterem Artikel sein. Ein Wert darüber (Billbee hatte am 02.01.2027
 * kurz 14 × 6,49 € für 14 Karten) ist ein Importfehler: er wird nicht übernommen, der echte Wert kommt beim nächsten Abruf.
 */
export function versandPlausibel(versand: number | null | undefined, stueck: number): boolean {
  if (versand == null) return true;
  if (!(stueck >= 2)) return true;
  return versand <= VERSAND_GRUNDSATZ_MAX + VERSAND_JE_WEITEREM_ARTIKEL * (stueck - 1) + 0.005;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function starsForProfit(profit: number): StarCount | null {
  if (profit < 0) return null;
  if (profit >= 6) return 5;
  if (profit >= 4) return 4;
  if (profit >= 2) return 3;
  if (profit >= 0.5) return 2;
  return 1;
}

/** EU-Länder und die Schweiz (ISO-Code): hierhin geht eine kleine Bestellung ohne Tracking (Chris, 02.12.2026). */
export const EU_CH_CODES: ReadonlySet<string> = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "CH"]);
/** Länder, die immer mit Tracking rausgehen, weil Chris dort wenig Erfahrung hat (Malta). */
export const ALWAYS_TRACKED_CODES: ReadonlySet<string> = new Set(["MT"]);

/** Geht die Auslandsbestellung mit Tracking raus? Nein nur bei einem Artikelwert unter der Schwelle in EU und Schweiz, nie nach Malta. */
export function isTrackedForeign(country: string | null | undefined, revenue: number, shipping: Pick<OrderShippingSettings, "foreignUntrackedBelow">): boolean {
  const code = (country ?? "").trim().toUpperCase();
  if (ALWAYS_TRACKED_CODES.has(code)) return true;
  if (!EU_CH_CODES.has(code)) return true;
  return !(revenue < shipping.foreignUntrackedBelow);
}

export const isForeign = (country: string | null | undefined): boolean => !!country && country.trim().toUpperCase() !== "DE" && !/^(deutschland|germany)$/i.test(country.trim());

/**
 * Briefmarke beim Einschreiben nach Artikelzahl (Chris, 21.12.): bis 3 Artikel die Grundmarke (Einstellung, z. B. 0,95), ab 4 Artikeln 1,10, ab 12 Artikeln 1,80.
 * Das Einschreiben Einwurf zahlt jede Bestellung ab dem Warenkorb-Schwellwert voll (kein Anteil mehr, `domesticRegisteredShare` ist ohne Wirkung).
 */
export const STAMP_FROM_4 = 1.1;
export const STAMP_FROM_12 = 1.8;
export function registeredStamp(units: number, shipping: Pick<OrderShippingSettings, "domesticStamp">): number {
  if (units >= 12) return Math.max(STAMP_FROM_12, shipping.domesticStamp);
  if (units >= 4) return Math.max(STAMP_FROM_4, shipping.domesticStamp);
  return shipping.domesticStamp;
}

/** Porto je Bestellung nach Inland/Ausland plus Verpackung je Stueck. */
export function orderShipping(units: number, foreign: boolean, shipping: OrderShippingSettings, settings: CostSettingsValues, shop: ShopVolume | null, revenue = 0, country: string | null = null): { postage: number; packaging: number; tracked: boolean; registered: boolean } {
  const registered = !foreign && revenue >= shipping.domesticRegisteredFrom;
  const tracked = foreign ? isTrackedForeign(country, revenue, shipping) : false;
  const postage = foreign
    ? shipping.foreignLetter + (tracked ? shipping.foreignTracking : 0)
    : registered
      ? registeredStamp(units, shipping) + shipping.domesticRegistered
      : shipping.domesticLetter * (1 - shipping.domesticHighShare) + shipping.domesticLetterHigh * shipping.domesticHighShare;
  return { postage, packaging: packagingPerUnit("single", shop, settings) * units, tracked, registered };
}

/** Verteilt die Kosten der Bestellung nach Umsatzanteil auf die Positionen; der Rest (Cent-Rundung) geht an die letzte, damit die Summe stimmt. */
function splitLines(items: RatingItem[], ekOf: (i: RatingItem) => number, revenue: number, totalCost: number, ust: number, ustGewicht: (i: RatingItem) => number): OrderLineRating[] {
  const cost = r2(totalCost);
  let given = 0;
  let ustGiven = 0;
  const gewichte = items.map(ustGewicht);
  const gSumme = gewichte.reduce((a, b) => a + b, 0);
  return items.map((i, n) => {
    const rev = r2(i.qty * i.unitPrice);
    const c = n === items.length - 1 ? r2(cost - given) : r2(revenue > 0 ? (cost * (i.qty * i.unitPrice)) / revenue : cost / items.length);
    given += c;
    const ek = r2(i.qty * ekOf(i));
    const u = n === items.length - 1 ? r2(ust - ustGiven) : r2(gSumme > 0 ? (ust * gewichte[n]) / gSumme : ust / items.length);
    ustGiven += u;
    return { revenue: rev, ek, cost: c, profit: r2(rev - ek - c), ust: u };
  });
}

export function rateOrder(input: OrderRatingInput): OrderRating {
  const { items, settings, shop, placedAt, promo } = input;
  // Regel nach Bestelldatum, nicht nach settings.umsatzsteuer (siehe Kopfkommentar).
  const u = umsatzsteuerAm(placedAt);
  const vatRegime: "klein" | "regel" = u ? "regel" : "klein";
  const ks = withUmsatzsteuer(settings, u);
  const orderAdRate = Math.max(0, input.adRate ?? settings.adFeeRate);
  const units = items.reduce((s, i) => s + i.qty, 0);
  const revenue = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const real = (i: RatingItem) => (i.ek !== null && (i.ek > 0 || (i.manual === true && i.ek >= 0)) ? i.ek : null);
  const est = (i: RatingItem) => (i.ekEstimate != null && i.ekEstimate > 0 ? i.ekEstimate : null);
  const knownEk = items.every((i) => real(i) !== null || est(i) !== null);
  const ekEstimated = items.some((i) => real(i) === null && est(i) !== null);
  // Einkauf je Stueck: bei Regelbesteuerung ohne Vorsteuer auf den Rechnungsanteil (ekNetto), sonst wie gezahlt.
  // Mit Topf-Angabe (ab 2027, Zuteilung der Lose): § 25a-Stücke zählen mit vollem EK (keine Vorsteuer), 19-%-Stücke wie bisher netto.
  const mitTopf = !!u && items.some((i) => i.stk25a !== undefined);
  const q25 = (i: RatingItem) => (mitTopf ? Math.max(0, Math.min(i.qty, i.stk25a ?? 0)) : 0);
  const ekJe = (i: RatingItem) => real(i) ?? est(i) ?? 0;
  const ekLine = (i: RatingItem) => q25(i) * ekJe(i) + (i.qty - q25(i)) * ekNetto(ekJe(i), ks);
  const ekOf = (i: RatingItem) => (i.qty > 0 ? ekLine(i) / i.qty : 0);
  const ek = items.reduce((s, i) => s + ekLine(i), 0);
  // Basis-Anzeigen: Satz auf den Artikelpreis. Kleinunternehmer: Umsatzsteuer obendrauf (Beleg 25-15458-91573: 10 % x 1,19 = 11,9 % je Artikel); Regelbesteuerung: netto.
  const adNet = items.reduce((sum, i) => sum + i.qty * i.unitPrice * Math.max(0, i.adRate ?? orderAdRate), 0);
  const adFee = u ? adNet : adNet * (1 + settings.ebayCommissionVat);
  // Einkaufs-Versand wie im Sortiment (dieselbe Funktion): Porto aller Einkaufsbestellungen / verkaufte Stueck, je verkauftem Stueck dieser Bestellung. Ohne USt.
  const buyShipping = units * buyShippingShare({ shop }, settings);
  const foreign = isForeign(input.country);
  const shipSettings = input.shipping ?? DEFAULT_ORDER_SHIPPING;
  const shipping = orderShipping(units, foreign, shipSettings, settings, shop, revenue, input.country);
  const { postage, tracked, registered } = shipping;
  // Verpackung: bei Regelbesteuerung netto (Vorsteuer), Porto (Briefmarken) ohne USt unveraendert.
  const packaging = u ? shipping.packaging / (1 + u.satz) : shipping.packaging;
  // Versand, den der Kaeufer zahlt: Wert aus Billbee, sonst bei Ausland der uebliche Satz, im Inland nichts.
  // Rückfall ohne echten Wert (oder bei unglaubwürdigem Wert): Grundsatz plus 0,25 € je weiterem Artikel.
  const echt = input.shippingPaid != null && input.shippingPaid >= 0 && versandPlausibel(input.shippingPaid, units);
  const shippingIncome = echt ? (input.shippingPaid as number) : foreign ? shipSettings.foreignBuyerPays + VERSAND_JE_WEITEREM_ARTIKEL * Math.max(0, units - 1) : 0;
  // eBay-Provision auf den Gesamtbetrag der Bestellung, also Artikel PLUS Versand vom Kaeufer (Chris, 08.12.2026: „die eBay-Gebuehren
  // fallen doch auch auf den Versand an“). Vorher nur auf den Artikelpreis; bei Auslandsbestellungen mit 9,99 € Versand fehlte so rund 0,60 €.
  const { fee, kind } = orderFee(revenue + shippingIncome, settings, placedAt, promo);
  const shippingPackaging = postage + packaging;
  // Umsatzsteuer auf Artikel UND Kaeufer-Versand (Versand ist steuerpflichtig).
  // Mit Topf-Angabe: 19-%-Stücke voll, § 25a-Stücke nur auf die Marge (Gesamtdifferenz der Bestellung, nie negativ). Der Käufer-Versand gehört bei
  // reiner § 25a-Bestellung zur Differenzbesteuerung (gleiche Zahl 19/119), sonst zählt er als 19 % („zu viel gezahlt, nie zu wenig“).
  let topf: OrderRating["topf"] = null;
  let ust = u ? (revenue + shippingIncome) * ustAnteil(u) : 0;
  if (u && mitTopf) {
    const vk25 = items.reduce((s, i) => s + q25(i) * i.unitPrice, 0);
    const ek25 = items.reduce((s, i) => s + q25(i) * ekJe(i), 0);
    const stk25 = items.reduce((s, i) => s + q25(i), 0);
    const rein25 = stk25 === units && units > 0;
    const basis25 = Math.max(0, vk25 + (rein25 ? shippingIncome : 0) - ek25);
    const basis19 = revenue - vk25 + (rein25 ? 0 : shippingIncome);
    ust = (basis25 + basis19) * ustAnteil(u);
    topf = stk25 === 0 ? "regel" : rein25 ? "25a" : "gemischt";
  }
  const netFactor = u ? 1 / (1 + u.satz) : 1;

  if (!knownEk || items.length === 0) {
    return {
      complete: false, ekEstimated: false, units, revenue: r2(revenue), ek: r2(ek), fee: r2(fee), adFee: r2(adFee), ust: r2(ust), vatRegime, topf, shippingPackaging: r2(shippingPackaging), shippingIncome: r2(shippingIncome), foreign, tracked, registered, lines: null, postage: r2(postage), packaging: r2(packaging), buyShipping: r2(buyShipping),
      profit: null, marginPct: null, stars: null, loss: false, feeKind: kind, hint: "Einkaufspreis fehlt bei mindestens einem Artikel und es gibt keinen Marktwert zum Schätzen, darum noch keine Sterne.",
    };
  }

  const profit = revenue + shippingIncome - ust - ek - fee - adFee - shippingPackaging - buyShipping;
  const stars = starsForProfit(profit);
  const loss = profit < 0;
  const marginPct = revenue + shippingIncome > 0 ? profit / ((revenue + shippingIncome) * netFactor) : null;
  const nachUst = u ? " und Umsatzsteuer" : "";
  let hint: string | null = null;
  if (ekEstimated) hint = "Einkaufspreis fehlt bei mindestens einem Artikel und ist nach dem Marktwert geschätzt (Nachkauf zum Marktwert). Gewinn und Sterne sind eine Näherung.";
  if (loss) hint = `Verlust: Einkauf, Gebühren${nachUst}, Porto und Verpackung kosten mehr, als die Bestellung bringt.`;
  else if (!ekEstimated && revenue > 0 && (shippingPackaging - shippingIncome) / revenue > 0.2 && units === 1) hint = `Porto und Verpackung (${shippingPackaging.toFixed(2).replace(".", ",")} €) kosten mehr als ein Fünftel des Verkaufspreises. Ein zweiter Artikel in der Bestellung würde den Gewinn deutlich heben.`;
  return {
    complete: true, ekEstimated, units, revenue: r2(revenue), ek: r2(ek), fee: r2(fee), adFee: r2(adFee), ust: r2(ust), vatRegime, topf, shippingPackaging: r2(shippingPackaging), shippingIncome: r2(shippingIncome), foreign, tracked, registered, lines: splitLines(items, ekOf, revenue, fee + adFee + ust + shippingPackaging + buyShipping - shippingIncome, ust, (i) => (mitTopf ? (i.qty - q25(i)) * i.unitPrice + Math.max(0, q25(i) * (i.unitPrice - ekJe(i))) : i.qty * i.unitPrice)), postage: r2(postage), packaging: r2(packaging), buyShipping: r2(buyShipping),
    profit: r2(profit), marginPct, stars, loss, feeKind: kind, hint,
  };
}
