import { withUmsatzsteuer, type CostSettingsValues } from "../pricing/costSettings";
import { ekNetto, packagingPerUnit, type ShopVolume } from "../pricing/costEngine";
import { umsatzsteuerAm, ustAnteil } from "../tax/regime";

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

/** Gebuehrenaktion von eBay (Chris, 24.11.): Provision und Fixbetrag je Bestellung, jeweils netto; die Umsatzsteuer kommt obendrauf. */
export interface EbayPromo {
  /** Variabler Satz auf den Verkaufspreis, zum Beispiel 0.049. */
  rate: number;
  /** Fixbetrag je Bestellung (netto), zum Beispiel 0.10. */
  fixedPerOrder: number;
  /** Letzter Tag der Aktion (YYYY-MM-DD) oder null, solange das Ende nicht bekannt ist. */
  until: string | null;
}

export const DEFAULT_EBAY_PROMO: EbayPromo = { rate: 0.049, fixedPerOrder: 0.1, until: "2027-03-31" };

/**
 * Porto je Bestellung (Chris, 28.11.): Inland kleine Bestellungen als Standardbrief (95 Cent), ab einem Warenkorb von 30 € Einschreiben Einwurf
 * plus 110er Briefmarke (zu 99 %); Ausland Brief kompakt international plus Tracking.
 */
export interface OrderShippingSettings {
  /** Inland unter der Schwelle: Standardbrief, EUR. */
  domesticLetter: number;
  /** Ab diesem Warenkorb (EUR) geht Inland mit Einschreiben raus. */
  domesticRegisteredFrom: number;
  /** Briefmarke Inland (110er) bei Einschreiben, EUR. */
  domesticStamp: number;
  /** Einschreiben Einwurf, EUR. */
  domesticRegistered: number;
  /** Anteil der Einschreiben-Sendungen mit Einschreiben Einwurf plus 110er Marke (0..1), Chris: 99 %. */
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
  /** Ersatz, wenn der EK fehlt: Marktwert je Artikel (Nachkauf zum Marktwert). Dann gilt der Gewinn als Naeherung. */
  ekEstimate?: number | null;
  /** EK von Hand gesetzt: zaehlt auch mit 0 (zum Beispiel Karte aus dem Display) als bekannt. */
  manual?: boolean;
}

export interface OrderRatingInput {
  items: RatingItem[];
  settings: CostSettingsValues;
  shop: ShopVolume | null;
  /** Zeitpunkt der Bestellung: nach dem Ende der Aktion gelten die normalen Gebuehren. */
  placedAt: Date;
  promo?: EbayPromo | null;
  /** Anzeigengebuehr (Basis-Anzeigen) als Satz auf den Verkaufspreis, netto, im Schnitt aller Bestellungen (zum Beispiel 0.10). 0/leer = keine Anzeigen. */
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
  /** Porto + Verpackung zusammen (Verpackung bei Regelbesteuerung netto). */
  shippingPackaging: number;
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

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Gilt die Aktion fuer diese Bestellung? Bis einschliesslich "until" (Ende des Tages, Berliner Zeit grob ueber UTC-Tag). */
export function promoApplies(promo: EbayPromo | null | undefined, placedAt: Date): promo is EbayPromo {
  if (!promo) return false;
  if (!promo.until) return true;
  const end = Date.parse(`${promo.until}T23:59:59+01:00`);
  return Number.isFinite(end) ? placedAt.getTime() <= end : true;
}

export function starsForProfit(profit: number): StarCount | null {
  if (profit < 0) return null;
  if (profit >= 6) return 5;
  if (profit >= 4) return 4;
  if (profit >= 2) return 3;
  if (profit >= 0.5) return 2;
  return 1;
}

/**
 * eBay-Gebuehr der ganzen Bestellung. Bis 31.12.2026 brutto (mit Umsatzsteuer-Aufschlag, wie das Kostenmodell sie fuer Kleinunternehmer
 * rechnet), ab 01.01.2027 (nach `placedAt`) NETTO: der Fixbetrag 0,45 gilt als brutto und wird /1,19 genommen, die Aktion ist schon netto.
 */
export function orderFee(revenue: number, settings: CostSettingsValues, placedAt: Date, promo?: EbayPromo | null): { fee: number; kind: "aktion" | "normal" } {
  const regel = umsatzsteuerAm(placedAt) !== null;
  const vat = 1 + settings.ebayCommissionVat;
  if (promoApplies(promo, placedAt)) return { fee: regel ? promo.fixedPerOrder + revenue * promo.rate : (promo.fixedPerOrder + revenue * promo.rate) * vat, kind: "aktion" };
  if (regel) return { fee: settings.ebayCommissionFixed / vat + revenue * settings.ebayCommissionRate, kind: "normal" };
  return { fee: settings.ebayCommissionFixed + revenue * settings.ebayCommissionRate * vat, kind: "normal" };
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

/** Porto je Bestellung nach Inland/Ausland plus Verpackung je Stueck. */
export function orderShipping(units: number, foreign: boolean, shipping: OrderShippingSettings, settings: CostSettingsValues, shop: ShopVolume | null, revenue = 0, country: string | null = null): { postage: number; packaging: number; tracked: boolean; registered: boolean } {
  const registered = !foreign && revenue >= shipping.domesticRegisteredFrom;
  const tracked = foreign ? isTrackedForeign(country, revenue, shipping) : false;
  const postage = foreign
    ? shipping.foreignLetter + (tracked ? shipping.foreignTracking : 0)
    : registered
      ? shipping.domesticStamp + shipping.domesticRegistered * shipping.domesticRegisteredShare
      : shipping.domesticLetter;
  return { postage, packaging: packagingPerUnit("single", shop, settings) * units, tracked, registered };
}

/** Verteilt die Kosten der Bestellung nach Umsatzanteil auf die Positionen; der Rest (Cent-Rundung) geht an die letzte, damit die Summe stimmt. */
function splitLines(items: RatingItem[], ekOf: (i: RatingItem) => number, revenue: number, totalCost: number): OrderLineRating[] {
  const cost = r2(totalCost);
  let given = 0;
  return items.map((i, n) => {
    const rev = r2(i.qty * i.unitPrice);
    const c = n === items.length - 1 ? r2(cost - given) : r2(revenue > 0 ? (cost * (i.qty * i.unitPrice)) / revenue : cost / items.length);
    given += c;
    const ek = r2(i.qty * ekOf(i));
    return { revenue: rev, ek, cost: c, profit: r2(rev - ek - c) };
  });
}

export function rateOrder(input: OrderRatingInput): OrderRating {
  const { items, settings, shop, placedAt, promo } = input;
  // Regel nach Bestelldatum, nicht nach settings.umsatzsteuer (siehe Kopfkommentar).
  const u = umsatzsteuerAm(placedAt);
  const vatRegime: "klein" | "regel" = u ? "regel" : "klein";
  const ks = withUmsatzsteuer(settings, u);
  const adRate = input.adRate && input.adRate > 0 ? input.adRate : 0;
  const units = items.reduce((s, i) => s + i.qty, 0);
  const revenue = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const real = (i: RatingItem) => (i.ek !== null && (i.ek > 0 || (i.manual === true && i.ek >= 0)) ? i.ek : null);
  const est = (i: RatingItem) => (i.ekEstimate != null && i.ekEstimate > 0 ? i.ekEstimate : null);
  const knownEk = items.every((i) => real(i) !== null || est(i) !== null);
  const ekEstimated = items.some((i) => real(i) === null && est(i) !== null);
  // Einkauf je Stueck: bei Regelbesteuerung ohne Vorsteuer auf den Rechnungsanteil (ekNetto), sonst wie gezahlt.
  const ekOf = (i: RatingItem) => ekNetto(real(i) ?? est(i) ?? 0, ks);
  const ek = items.reduce((s, i) => s + i.qty * ekOf(i), 0);
  const { fee, kind } = orderFee(revenue, settings, placedAt, promo);
  // Basis-Anzeigen: Satz auf den Artikelpreis. Kleinunternehmer: Umsatzsteuer obendrauf (Beleg 25-15458-91573: 10 % x 1,19 = 11,9 % je Artikel); Regelbesteuerung: netto.
  const adFee = u ? revenue * adRate : revenue * adRate * (1 + settings.ebayCommissionVat);
  const foreign = isForeign(input.country);
  const shipSettings = input.shipping ?? DEFAULT_ORDER_SHIPPING;
  const shipping = orderShipping(units, foreign, shipSettings, settings, shop, revenue, input.country);
  const { postage, tracked, registered } = shipping;
  // Verpackung: bei Regelbesteuerung netto (Vorsteuer), Porto (Briefmarken) ohne USt unveraendert.
  const packaging = u ? shipping.packaging / (1 + u.satz) : shipping.packaging;
  // Versand, den der Kaeufer zahlt: Wert aus Billbee, sonst bei Ausland der uebliche Satz, im Inland nichts.
  const shippingIncome = input.shippingPaid != null && input.shippingPaid >= 0 ? input.shippingPaid : foreign ? shipSettings.foreignBuyerPays : 0;
  const shippingPackaging = postage + packaging;
  // Umsatzsteuer auf Artikel UND Kaeufer-Versand (Versand ist steuerpflichtig).
  const ust = u ? (revenue + shippingIncome) * ustAnteil(u) : 0;
  const netFactor = u ? 1 / (1 + u.satz) : 1;

  if (!knownEk || items.length === 0) {
    return {
      complete: false, ekEstimated: false, units, revenue: r2(revenue), ek: r2(ek), fee: r2(fee), adFee: r2(adFee), ust: r2(ust), vatRegime, shippingPackaging: r2(shippingPackaging), shippingIncome: r2(shippingIncome), foreign, tracked, registered, lines: null, postage: r2(postage), packaging: r2(packaging),
      profit: null, marginPct: null, stars: null, loss: false, feeKind: kind, hint: "Einkaufspreis fehlt bei mindestens einem Artikel und es gibt keinen Marktwert zum Schätzen, darum noch keine Sterne.",
    };
  }

  const profit = revenue + shippingIncome - ust - ek - fee - adFee - shippingPackaging;
  const stars = starsForProfit(profit);
  const loss = profit < 0;
  const marginPct = revenue + shippingIncome > 0 ? profit / ((revenue + shippingIncome) * netFactor) : null;
  const nachUst = u ? " und Umsatzsteuer" : "";
  let hint: string | null = null;
  if (ekEstimated) hint = "Einkaufspreis fehlt bei mindestens einem Artikel und ist nach dem Marktwert geschätzt (Nachkauf zum Marktwert). Gewinn und Sterne sind eine Näherung.";
  if (loss) hint = `Verlust: Einkauf, Gebühren${nachUst}, Porto und Verpackung kosten mehr, als die Bestellung bringt.`;
  else if (!ekEstimated && revenue > 0 && (shippingPackaging - shippingIncome) / revenue > 0.2 && units === 1) hint = `Porto und Verpackung (${shippingPackaging.toFixed(2).replace(".", ",")} €) kosten mehr als ein Fünftel des Verkaufspreises. Ein zweiter Artikel in der Bestellung würde den Gewinn deutlich heben.`;
  return {
    complete: true, ekEstimated, units, revenue: r2(revenue), ek: r2(ek), fee: r2(fee), adFee: r2(adFee), ust: r2(ust), vatRegime, shippingPackaging: r2(shippingPackaging), shippingIncome: r2(shippingIncome), foreign, tracked, registered, lines: splitLines(items, ekOf, revenue, fee + adFee + ust + shippingPackaging - shippingIncome), postage: r2(postage), packaging: r2(packaging),
    profit: r2(profit), marginPct, stars, loss, feeKind: kind, hint,
  };
}
