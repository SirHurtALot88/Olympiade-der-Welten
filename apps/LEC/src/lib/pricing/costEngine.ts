import type { CostSettingsValues } from "./costSettings";
import { ustAnteil } from "../tax/regime";
import { ebayCommission, promoApplies, type EbayPromo } from "./ebayFees";

/**
 * Steuer-Modus der Engine: `settings.umsatzsteuer` gesetzt = Regelbesteuerung (ab 01.01.2027), dann rechnet alles NETTO:
 * Gebuehren, Verpackung, Abos und der Einkauf mit Rechnung ohne Vorsteuer, die Umsatzsteuer steht als eigener Posten (`ust`),
 * die Marge bezieht sich auf den Nettoumsatz. Ohne Regel (null/undefined) bleibt es das Kleinunternehmer-Brutto-Modell wie bisher.
 */

/** Faktor Brutto -> Netto-Umsatz: 1/(1+Satz) bei Regelbesteuerung, sonst 1. */
export function nettoFaktor(settings: CostSettingsValues): number {
  const u = settings.umsatzsteuer;
  return u ? 1 / (1 + u.satz) : 1;
}

/** Einkaufspreis ohne Vorsteuer: nur der Teil mit Rechnung und ausgewiesener USt wird um den USt-Anteil gekuerzt. Ohne Regel unveraendert. */
export function ekNetto(ek: number, settings: CostSettingsValues): number {
  const u = settings.umsatzsteuer;
  return u ? ek * (1 - u.ekMitRechnung * ustAnteil(u)) : ek;
}

/**
 * Anteil des eBay-Festbetrags je Stueck: eBay berechnet ihn je BESTELLUNG (Beleg 28.11.: 0,10 € einmal fuer eine Bestellung mit 2 Stueck),
 * im Stueckpreis also geteilt durch die Artikel je Bestellung (gemessen, Vorgabe 1,5).
 */
export function fixedFeeShare(settings: CostSettingsValues): number {
  return 1 / Math.max(1, settings.itemsPerOrder);
}

/**
 * Lineares Gebuehrenmodell: Gebuehr + USt (VK) = feeFixed + VK x feeRate. Ohne Regel brutto wie bisher
 * (feeFixed = 0,45 je Bestellung / Artikel je Bestellung; feeRate = (Provision + Anzeigen) x 1,19). Mit Regel netto: feeFixed = (0,45 / 1,19)
 * je Bestellung / Artikel je Bestellung, feeRate = Provision + Anzeigen PLUS Umsatzsteuer-Anteil 19/119 (die USt ist ein Abzug vom VK wie
 * eine Gebuehr).
 */
export function linearFeeModel(settings: CostSettingsValues, adRate: number): { feeFixed: number; feeRate: number } {
  const u = settings.umsatzsteuer;
  const share = fixedFeeShare(settings);
  if (!u) return { feeFixed: settings.ebayCommissionFixed * share, feeRate: (settings.ebayCommissionRate + adRate) * (1 + settings.ebayCommissionVat) };
  return {
    feeFixed: (settings.ebayCommissionFixed / (1 + settings.ebayCommissionVat)) * share,
    feeRate: settings.ebayCommissionRate + adRate + ustAnteil(u),
  };
}

export type ItemKind = "single" | "pack";

/**
 * Shopweite Verkaufsmengen (365 Tage), aus denen sich Fixkosten-Umlage und
 * Einschreiben-Satz ableiten. EIN Wert fuer den ganzen Shop, nicht je Artikel.
 */
export interface ShopVolume {
  /** N: insgesamt verkaufte Stueck in 365 Tagen (alle Karten-Artikel). */
  units365d: number;
  /**
   * N_T: davon Stueck mit VK >= `registeredThreshold`. `null` = unbekannt
   * (z. B. nur eine bekannte Gesamtzahl aus einem frueheren Import) ->
   * Einschreiben-Rueckfall auf den flachen Satz S*C/N.
   */
  unitsAtOrAboveThreshold: number | null;
}

/**
 * Baut das ShopVolume aus Zeilen mit Stueckzahl und Ø-VK (Billbee-Zeilen bzw.
 * Fenster-Aggregate). Gemeinsame Quelle fuer Import UND Anzeige, damit beide
 * dieselbe Zahl sehen.
 */
export function computeShopVolume(
  rows: ReadonlyArray<{ qty: number; avgPrice: number }>,
  settings: CostSettingsValues
): ShopVolume {
  let units = 0;
  let atOrAbove = 0;
  for (const row of rows) {
    if (!(row.qty > 0)) continue;
    units += row.qty;
    if (row.avgPrice >= settings.registeredThreshold) atOrAbove += row.qty;
  }
  return { units365d: units, unitsAtOrAboveThreshold: atOrAbove };
}

export interface HkInput {
  /** Einkaufspreis der Verkaufseinheit (bei Pack bereits der Pack-EK). */
  ek: number;
  kind: ItemKind;
  /** @deprecated Ohne Wirkung (die Einkaufs-Porto-Staffel ab 5 Stueck ist entfallen); bleibt nur, damit Aufrufer ausserhalb des Kostenkerns uebersetzen. */
  purchaseQty?: number;
  /** Pack-Groesse (z. B. 3 bei "3x"). Nur fuer "pack" relevant. */
  packSize?: number;
  /**
   * Fixkosten-Anteil je verkaufter Einheit (siehe fixedCostPerUnit()) — EIN
   * shopweiter Wert, nicht pro Artikel! eBay-Shop-/Billbee-/Lexoffice-Gebuehren
   * sind Gesamt-Fixkosten des Shops, keine Artikel-Fixkosten: sie muessen durch
   * die shopweite 365-Tage-Stueckzahl geteilt werden, nicht durch die
   * Verkaufsmenge des einzelnen Artikels (sonst wuerden Nischen-Artikel mit
   * wenigen Verkaeufen faelschlich die komplette Fixkostenlast allein tragen).
   */
  fixedCostPerUnit: number;
  /**
   * Verkaufspreis, zu dem der HK gerechnet wird. Das Einschreiben haengt am
   * VK (ab `registeredThreshold` real 2,35 EUR, darunter nur der anteilige
   * Satz) — siehe registeredCostPerUnit(). `null` = VK unbekannt -> flacher
   * Durchschnittssatz S*C/N.
   */
  vk: number | null;
  /** Shopweite Mengen fuer den Einschreiben-Satz unter der Schwelle. `null` = unbekannt. */
  shop: ShopVolume | null;
}

/**
 * Einkaufs-Versand je verkaufter Einheit: das Porto faellt je Einkaufsbestellung an (1,15 €), nicht je Stueck. Mit Kalkulation nach Volumen:
 * Einkaufsbestellungen im Jahr x 1,15 € / verkaufte Stueck (904 x 1,15 / 2.850 = 0,365 €, BETRIEBSZAHLEN.md). Ohne Volumen der Rueckfall
 * "Bestellporto x `buyShippingShareFactor`" (Chris: "ich kalkuliere beim einkauf den versand zu 50% ein"). Ein 3er-Pack gilt als EINE Einheit.
 * EINE Funktion fuer Sortiment (`computeHk`) und Bestellungen (`rateOrder`).
 */
export function buyShippingShare(input: Pick<HkInput, "shop">, settings: CostSettingsValues): number {
  if (settings.volumeBasedCosts && input.shop && input.shop.units365d > 0) {
    return (settings.buyOrdersPerYear * settings.buyShippingUnderFive) / input.shop.units365d;
  }
  return settings.buyShippingUnderFive * settings.buyShippingShareFactor;
}

/**
 * Einschreiben-Satz je Stueck UNTER der Schwelle (r):
 *   r = max(0, S - N_T) * C / (N - N_T)
 * S = Marken/Jahr, C = Kosten je Einschreiben, N = shopweite Stueckzahl/365T,
 * N_T = Stueck mit VK >= Schwelle T. Alle Marken, die nicht fuer Warenkoerbe
 * ab T draufgehen, verteilen sich auf die uebrigen Stuecke.
 * Rueckfall ohne N_T: flacher Satz S*C/N. Ohne N: 0 (nichts umzulegen).
 */
export function registeredRateBelowThreshold(shop: ShopVolume | null, settings: CostSettingsValues): number {
  if (!shop || !(shop.units365d > 0)) return 0;
  const { registeredStampsPerYear: S, registeredCostPerShipment: C } = settings;
  const N = shop.units365d;
  const NT = shop.unitsAtOrAboveThreshold;
  if (NT === null) return (S * C) / N;
  const below = N - NT;
  if (below <= 0) return 0;
  return (Math.max(0, S - NT) * C) / below;
}

/**
 * Einschreiben-Kosten je Stueck (Chris: "ab 30 euro warenkorb mit einschreiben
 * einwurf", ca. 100 Marken/Jahr a 2,35 EUR):
 *   registered(VK) = VK >= T ? C : r
 * Eine 35-EUR-Karte traegt real 2,35 EUR, eine 4,99er meist nichts. `vk = null`
 * (unbekannt) -> flacher Durchschnitt S*C/N.
 */
export function registeredCostPerUnit(
  vk: number | null,
  shop: ShopVolume | null,
  settings: CostSettingsValues
): number {
  if (vk !== null && vk >= settings.registeredThreshold) return settings.registeredCostPerShipment;
  if (vk === null) {
    if (!shop || !(shop.units365d > 0)) return 0;
    return (settings.registeredStampsPerYear * settings.registeredCostPerShipment) / shop.units365d;
  }
  return registeredRateBelowThreshold(shop, settings);
}

/**
 * Summe ALLER Jahres-Fixkostenfelder (eBay-Shop + Billbee + Lexoffice + Verpackungslizenz + Sonstige), EUR/Jahr.
 * Mit Umsatzsteuer-Regel sind die vier Abo-/Lizenzposten netto (/1,19, Vorsteuer); `fixedYearlyOther` bleibt unveraendert.
 */
export function totalFixedYearly(settings: CostSettingsValues): number {
  const mitUst = settings.fixedYearlyEbayShop + settings.fixedYearlyBillbee + settings.fixedYearlyLexoffice + settings.fixedYearlyPackagingLicense;
  const u = settings.umsatzsteuer;
  return (u ? mitUst / (1 + u.satz) : mitUst) + settings.fixedYearlyOther;
}

/**
 * Fixkosten-Anteil je verkaufter Einheit, SHOPWEIT (KONZEPT §7.3):
 * (eBay-Shop + Billbee + Lexoffice + Verpackungslizenz + Sonstige) EUR/Jahr geteilt durch
 * die INSGESAMT im Shop verkauften Stueck in 365 Tagen (ueber alle Artikel
 * hinweg) — einmal pro Import berechnen, dann als Konstante an jeden Artikel
 * weiterreichen. Alle fuenf Felder sind JAHRESwerte (95 EUR/Monat = 1140).
 */
export function fixedCostPerUnit(totalShopUnitsSold365d: number, settings: CostSettingsValues): number {
  if (totalShopUnitsSold365d <= 0) return 0;
  return totalFixedYearly(settings) / totalShopUnitsSold365d;
}

export interface HkBreakdown {
  /** Einkaufspreis; mit Umsatzsteuer-Regel NETTO (ohne Vorsteuer), siehe `ekVorsteuer`. */
  ek: number;
  /** Nur mit Umsatzsteuer-Regel: die herausgerechnete Vorsteuer auf den Einkauf je Einheit (brutto-EK = ek + ekVorsteuer). */
  ekVorsteuer?: number;
  buyShipping: number;
  shipping: number;
  registeredMail: number;
  packaging: number;
  fixedCostShare: number;
  total: number;
}

/**
 * Versand je Stueck (Inland). Neu: durchschnittliches Porto je Sendung (Standard/Aufschlag-Stufe nach Anteil) geteilt durch die
 * Artikel je Bestellung. Packs behalten den festen Wert. Ohne `volumeBasedCosts` der alte feste Stueckwert.
 */
export function shippingPerUnit(kind: ItemKind, settings: CostSettingsValues): number {
  if (kind === "pack" || !settings.volumeBasedCosts) return kind === "pack" ? settings.shippingPack : settings.shippingSingle;
  const avgPostage = settings.shippingDomesticLow * (1 - settings.shippingHighShare) + settings.shippingDomesticHigh * settings.shippingHighShare;
  return avgPostage / Math.max(1, settings.itemsPerOrder);
}

/** Verpackung je Stueck. Neu: Jahreskosten / verkaufte Stueck (365 T); ohne Volumen der alte feste Wert. Pack-Aufschlag wie bisher (0,062 zu 0,053). */
export function packagingPerUnit(kind: ItemKind, shop: ShopVolume | null, settings: CostSettingsValues): number {
  const base = kind === "pack" ? settings.packagingPack : settings.packagingSingle;
  if (!settings.volumeBasedCosts || !shop || !(shop.units365d > 0)) return base;
  const perUnit = settings.packagingYearly / shop.units365d;
  return kind === "pack" ? perUnit * (settings.packagingPack / settings.packagingSingle) : perUnit;
}

/**
 * Selbstkosten HK (KONZEPT §7.3), ohne eBay-Verkaufsgebuehr.
 * Mit Umsatzsteuer-Regel netto: EK ohne die Vorsteuer des Rechnungsanteils, Verpackung /(1 + Satz); Einkaufs-Porto, Versand und
 * Einschreiben (Briefmarken) haben keine USt und bleiben. `input.fixedCostPerUnit` kommt aus `fixedCostPerUnit()` (dort schon netto).
 */
export function computeHk(input: HkInput, settings: CostSettingsValues): HkBreakdown {
  const u = settings.umsatzsteuer;
  const buyShipping = buyShippingShare(input, settings);
  const shipping = shippingPerUnit(input.kind, settings);
  const registeredMail = registeredCostPerUnit(input.vk, input.shop, settings);
  const packagingGross = packagingPerUnit(input.kind, input.shop, settings);
  const packaging = u ? packagingGross / (1 + u.satz) : packagingGross;
  const fixed = input.fixedCostPerUnit;
  const ek = ekNetto(input.ek, settings);

  const total = ek + buyShipping + shipping + registeredMail + packaging + fixed;

  return {
    ek,
    ...(u ? { ekVorsteuer: input.ek - ek } : {}),
    buyShipping,
    shipping,
    registeredMail,
    packaging,
    fixedCostShare: fixed,
    total,
  };
}

export interface EbayFeeBreakdown {
  commission: number;
  adFee: number;
  total: number;
}

export interface EbayFeeOptions {
  /** Gebuehrenaktion (4,9 % + 0,10 € je Bestellung). Greift nur zusammen mit `at` und nur bis zum Ende der Aktion. Ohne: normale Provision. */
  promo?: EbayPromo | null;
  /** Zeitpunkt des Verkaufs fuer die Aktionspruefung. */
  at?: Date;
  /** Artikel je Bestellung fuer den Festbetrag je Stueck; Standard `settings.itemsPerOrder`. */
  itemsPerOrder?: number;
}

/**
 * eBay-Verkaufsgebuehren fuer einen VK-Preis (KONZEPT §7.3):
 * Provision = (0,45 EUR je BESTELLUNG / Artikel je Bestellung) + VK x 11% x 1,19 (Provision inkl. 19% USt-Aufschlag)
 * Anzeigen  = VK x Ad-Rate x 1,19
 * Mit Umsatzsteuer-Regel NETTO (Vorsteuer wird verrechnet): Provision = 0,45 / 1,19 / Artikel je Bestellung + VK x 11 %, Anzeigen = VK x Ad-Rate.
 * Die eigene Umsatzsteuer auf den Verkauf steht NICHT in `total`, sondern in `MarginResult.ust`. Dieselbe Provisionsrechnung (`ebayCommission`)
 * rechnet die Bestellseiten; hier nur der Festbetrag anteilig je Stueck.
 */
export function computeEbayFees(
  vk: number,
  adRate: number,
  settings: CostSettingsValues,
  opts: EbayFeeOptions = {}
): EbayFeeBreakdown {
  const regel = !!settings.umsatzsteuer;
  const fixedShare = 1 / Math.max(1, opts.itemsPerOrder ?? settings.itemsPerOrder);
  const promo = opts.promo && opts.at && promoApplies(opts.promo, opts.at) ? opts.promo : null;
  const commission = ebayCommission(vk, settings, { regel, fixedShare, promo }).fee;
  const adFee = regel ? vk * adRate : vk * adRate * (1 + settings.ebayCommissionVat);
  return { commission, adFee, total: commission + adFee };
}

export interface MarginResult {
  vk: number;
  ebayFees: EbayFeeBreakdown;
  /** Umsatzsteuer auf den Verkauf (VK x 19/119), 0 ohne Umsatzsteuer-Regel. */
  ust: number;
  hk: number;
  profit: number;
  /** Gewinn relativ zum VK (Kleinunternehmer) bzw. zum Nettoumsatz VK/(1+Satz) (Regelbesteuerung). */
  marginPct: number;
}

/**
 * Gewinn/Gewinnmarge fuer einen konkreten VK (KONZEPT §7.3): Gewinn = VK - VK-Kosten - USt - HK.
 * Mit Umsatzsteuer-Regel: Gebuehren und HK netto, Marge relativ zum Nettoumsatz.
 */
export function computeMargin(
  vk: number,
  hk: number,
  adRate: number,
  settings: CostSettingsValues
): MarginResult {
  const ebayFees = computeEbayFees(vk, adRate, settings);
  const u = settings.umsatzsteuer;
  const ust = u ? vk * ustAnteil(u) : 0;
  const profit = vk - ebayFees.total - ust - hk;
  const marginPct = vk === 0 ? 0 : profit / (vk * nettoFaktor(settings));
  return { vk, ebayFees, ust, hk, profit, marginPct };
}

/**
 * Zielspanne des VK (Chris, 13.10.): Deckungsbeitrags-Marge — also VOR Fixkosten — mindestens
 * 25 %, optimal 33 %. Ein Maßstab fuer das ganze Board (Sortiment-Korridor, Marktpreise, Cockpit).
 */
export const DB_MARGIN_MIN = 0.25;
export const DB_MARGIN_OPT = 0.33;

/**
 * Untergrenze 4,99 € (seit September): Billigkarten sind bewusst Warenkorb-Fueller. Ein Artikel,
 * der auf der Untergrenze steht, ist "im Rahmen", auch wenn die reine Margenrechnung weniger
 * verlangen wuerde.
 */
export const PRICE_FLOOR = 4.99;

/** Toleranz gegen x,99-Rundung: knapp neben der Spanne ist noch keine Abweichung. */
export const RANGE_TOLERANCE = 0.03;

export interface TargetContext {
  kind: ItemKind;
  packSize?: number;
  /** Shopweite Mengen fuer den Einschreiben-Satz. `null` = unbekannt. */
  shop: ShopVolume | null;
  /** Effektiver Anzeigensatz dieses Angebots (`effectiveAdRate`); ohne Angabe der globale Satz `settings.adFeeRate`. */
  adRate?: number;
}

export interface TargetRange {
  /** VK fuer 25 % Deckungsbeitrags-Marge, mindestens PRICE_FLOOR. */
  min: number;
  /** VK fuer 33 %, mindestens PRICE_FLOOR. */
  opt: number;
}

export interface PriceCorridor {
  /** Vollkosten-HK (inkl. shopweitem Fixkostenanteil), nur zur Anzeige der Vollkosten-Marge. */
  hk: number;
  currentVkFees: EbayFeeBreakdown;
  /** Zielspanne: VK-MIN (25 %) / VK-GUT (33 %) Deckungsbeitrags-Marge, mindestens 4,99 €. */
  vkMin: number;
  vkGood: number;
  /** HK OHNE Fixkostenanteil (Basis der Deckungsbeitrags-Rechnung). */
  hkContribution: number;
  /**
   * Deckungsbeitrags-Grenze: VK, bei dem der Gewinn VOR Fixkosten genau 0 ist.
   * Darunter verliert Chris bei jedem Verkauf echtes Geld (Ware, Porto, Gebuehren
   * werden nicht mehr gedeckt) — unabhaengig davon, wie die Fixkosten verteilt werden.
   */
  vkContribution: number;
  /** Ziel-Marge der MIN-Linie: 25 % Deckungsbeitrag. */
  targetMargin: number;
  /** Lineares Gebuehrenmodell fuer den Korridor-Ad-Satz: Gebuehr(VK) = feeFixed + VK x feeRate. */
  feeFixed: number;
  /** Mit Umsatzsteuer-Regel inklusive Umsatzsteuer-Anteil (19/119), siehe `linearFeeModel`. */
  feeRate: number;
  /** Faktor Brutto -> Nettoumsatz (1/(1+Satz) bei Regelbesteuerung, sonst 1): Margen beziehen sich auf VK x netFactor. */
  netFactor: number;
}

/**
 * Zielspanne zu einem EK der Verkaufseinheit: VK fuer 25 % bis 33 % Deckungsbeitrags-Marge
 * (mit dem EINEN Anzeigensatz, siehe `TargetContext.adRate`), mindestens PRICE_FLOOR. Eine Quelle fuer Sortiment-Korridor
 * (EK = eigener EK) und Marktpreise/Cockpit (EK = Cardmarket-Marktwert).
 */
export function computeTargetRange(ek: number, ctx: TargetContext, settings: CostSettingsValues): TargetRange {
  const input = { ek, kind: ctx.kind, packSize: ctx.packSize, shop: ctx.shop };
  const adRate = ctx.adRate ?? settings.adFeeRate;
  const min = targetPriceForMargin(input, DB_MARGIN_MIN, adRate, settings);
  const opt = targetPriceForMargin(input, DB_MARGIN_OPT, adRate, settings);
  return { min: Math.max(PRICE_FLOOR, min ?? PRICE_FLOOR), opt: Math.max(PRICE_FLOOR, opt ?? PRICE_FLOOR) };
}

/**
 * Marktdeckel (Chris, 13.10.): Bei teuren Karten gibt der Markt keinen grossen Aufschlag her —
 * "selten mehr als das 1,5-fache vom Marktwert, das waere schon ein super guter Deal"
 * (Dominus-Funke: Einkauf rund 48 €, verkauft fuer 69,99 €); eine Karte mit Marktwert 120 geht
 * bei etwa 150 weg, man bietet sie bei 170-180 an. Die 25-%-Marge-Regel (rund das Doppelte
 * des EK) ist dort nicht erreichbar.
 *
 * Bis CHEAP_UNTIL € Marktwert gilt allein die Margenregel (Chris' eigene Formel
 * 3 x EK + 0,99 liegt dort bei 3,2-fach). Ab EXPENSIVE_FROM € gilt der Deckel von 1,5-fach,
 * dazwischen gleitet der Faktor linear herunter.
 */
export const CHEAP_UNTIL = 5;
export const EXPENSIVE_FROM = 40;
export const CAP_FACTOR_CHEAP = 3.2;
export const CAP_FACTOR_EXPENSIVE = 1.5;
/** Realistische Verkaufszone unter dem Deckel: ab 1,25-fach (statt 1,5-fach) gilt ein Preis noch als marktgerecht. */
export const SELL_ZONE_LOW = 1.25 / 1.5;

/** Hoechster realistischer Aufschlag auf den Marktwert; null = kein Deckel (billige Karten). */
export function marketCapFactor(market: number): number | null {
  if (!(market > CHEAP_UNTIL)) return null;
  if (market >= EXPENSIVE_FROM) return CAP_FACTOR_EXPENSIVE;
  const t = (market - CHEAP_UNTIL) / (EXPENSIVE_FROM - CHEAP_UNTIL);
  return CAP_FACTOR_CHEAP + (CAP_FACTOR_EXPENSIVE - CAP_FACTOR_CHEAP) * t;
}

export interface MarketTargetRange extends TargetRange {
  /** Der Marktdeckel hat die Spanne begrenzt (33 %-Preis oder auch 25 %-Preis liegen darueber). */
  capped: boolean;
  /** Ist die 25-%-Marge bei realistischem Preis erreichbar? Nein = der Markt gibt fuer diese Karte nicht mehr her. */
  marginReachable: boolean;
}

/**
 * Zielspanne bei Nachkauf zum Marktwert `market`: Margenregel (25-33 %) begrenzt durch den Marktdeckel.
 * Ist 25 % nicht erreichbar, ist die Spanne die Verkaufszone unter dem Deckel (1,25- bis 1,5-fach).
 */
export function computeMarketTargetRange(market: number, ctx: TargetContext, settings: CostSettingsValues): MarketTargetRange {
  const base = computeTargetRange(market, ctx, settings);
  const factor = marketCapFactor(market);
  if (factor === null) return { ...base, capped: false, marginReachable: true };
  const cap = Math.max(PRICE_FLOOR, factor * market);
  if (base.min <= cap) {
    // Mindestens 6 % Breite, damit die Spanne am Uebergang nicht zu einem Strich zusammenfaellt.
    const opt = Math.max(Math.min(base.opt, cap), base.min * 1.06);
    return { min: base.min, opt, capped: base.opt > cap, marginReachable: true };
  }
  return { min: Math.max(PRICE_FLOOR, SELL_ZONE_LOW * cap), opt: cap, capped: true, marginReachable: false };
}

/**
 * Preis-Korridor MIN/GUT plus Deckungsbeitrags-Grenze (Chris, 13.10.: 25 % Deckungsbeitrags-
 * Marge als Minimum, 33 % als Optimum):
 * VK-MIN = VK fuer 25 % Marge vor Fixkosten, VK-GUT = VK fuer 33 %, jeweils mit dem EK des
 * Artikels, den Gebuehren AM ZIELPREIS (geschlossene Form) und mindestens 4,99 €.
 * VK-DB  = (HK ohne Fixkosten + 0,45) / (1 - Gebuehrensatz)  (Gewinn vor Fixkosten = 0)
 *
 * Der HK wird als HkBreakdown uebergeben (nicht nur als Summe), weil die
 * Deckungsbeitrags-Linie den Fixkostenanteil herausrechnen muss.
 */
export function computePriceCorridor(
  hk: HkBreakdown,
  currentVk: number,
  settings: CostSettingsValues,
  ctx: TargetContext
): PriceCorridor {
  const adRate = ctx.adRate ?? settings.adFeeRate;
  const currentVkFees = computeEbayFees(currentVk, adRate, settings);
  const { feeFixed, feeRate } = linearFeeModel(settings, adRate);
  const hkContribution = hk.total - hk.fixedCostShare;
  // computeTargetRange rechnet den EK selbst netto: hier den Brutto-EK uebergeben (hk.ek ist mit Regel schon netto).
  const range = computeTargetRange(hk.ek + (hk.ekVorsteuer ?? 0), ctx, settings);
  return {
    hk: hk.total,
    currentVkFees,
    vkMin: range.min,
    vkGood: range.opt,
    hkContribution,
    vkContribution: feeRate < 1 ? (hkContribution + feeFixed) / (1 - feeRate) : Infinity,
    targetMargin: DB_MARGIN_MIN,
    feeFixed,
    feeRate,
    netFactor: nettoFaktor(settings),
  };
}

/**
 * Marge VOR Fixkosten (Deckungsbeitrags-Marge) bei einem VK: (VK - Gebuehren - HK ohne
 * Fixkosten) / VK. Das ist die Obergrenze der erreichbaren Vollkosten-Marge bei diesem VK —
 * mehr geht auch mit null Fixkosten nicht. Mit Umsatzsteuer-Regel steckt die USt in `feeRate`
 * und die Marge bezieht sich auf den Nettoumsatz VK x netFactor.
 */
export function contributionMarginAt(vk: number, corridor: PriceCorridor): number {
  if (vk <= 0) return 0;
  return (vk - corridor.feeFixed - vk * corridor.feeRate - corridor.hkContribution) / (vk * (corridor.netFactor ?? 1));
}

/** Vollkosten-Marge (nach Fixkosten) bei einem VK, im selben Gebuehrenmodell wie der Korridor. */
export function fullCostMarginAt(vk: number, corridor: PriceCorridor): number {
  if (vk <= 0) return 0;
  return (vk - corridor.feeFixed - vk * corridor.feeRate - corridor.hk) / (vk * (corridor.netFactor ?? 1));
}

export type PriceStatus = "unter_min" | "im_korridor" | "ueber_gut";

/**
 * Status "zu guenstig / im Korridor / zu teuer" fuer den Ampel-Pill: unter VK-MIN (25 %
 * Deckungsbeitrag, minus Toleranz) = unter_min, ueber VK-GUT (33 %, plus Toleranz) = ueber_gut.
 * Liegt der VK sogar unter der Deckungsbeitrags-Grenze, verliert jeder Verkauf echtes Geld —
 * das ist ebenfalls `unter_min`, steht aber ueber `vkContribution` ablesbar im Korridor.
 */
export function classifyPriceStatus(vk: number, corridor: PriceCorridor): PriceStatus {
  if (vk > corridor.vkGood * (1 + RANGE_TOLERANCE)) return "ueber_gut";
  if (vk >= corridor.vkMin * (1 - RANGE_TOLERANCE)) return "im_korridor";
  return "unter_min";
}

/**
 * Zielpreis fuer eine Deckungsbeitrags-Marge (Marge VOR Fixkosten, also nach Ware,
 * Einkaufs-Versand, Versand, Verpackung, Einschreiben und eBay-Gebuehren).
 * Chris, 13.10.: "25 % Deckungsbeitragsmarge als Minimum, 33 % waeren das Optimum."
 *
 * Geschlossene Form statt Schaetzung zum aktuellen VK (die Gebuehren haengen am
 * Zielpreis selbst):
 *   VK x (1 - Gebuehrensatz - m) = Fixgebuehr + HK ohne Fixkosten
 * Mit Umsatzsteuer-Regel: Gebuehrensatz enthaelt den USt-Anteil, die Marge gilt auf den Nettoumsatz:
 *   VK x (1 - feeRateNetto - ustAnteil - m/(1+Satz)) = Fixgebuehr netto + HK netto ohne Fixkosten
 * Das Einschreiben haengt ebenfalls am VK (ab Schwelle voller Satz); deshalb wird
 * es bis zur Konsistenz iteriert (hoechstens vier Schritte).
 *
 * `ek` ist der EK der Verkaufseinheit (bei Pack bereits Pack-EK). Null, wenn die
 * Marge mit dieser Kostenstruktur nicht erreichbar ist (Gebuehrensatz + m >= 1).
 */
export function targetPriceForMargin(
  input: Omit<HkInput, "vk" | "fixedCostPerUnit">,
  margin: number,
  adRate: number,
  settings: CostSettingsValues,
  fixedCostPerUnit = 0
): number | null {
  const { feeFixed, feeRate } = linearFeeModel(settings, adRate);
  const denom = 1 - feeRate - margin * nettoFaktor(settings);
  if (!(denom > 0)) return null;

  let vk: number | null = null;
  let guess: number | null = null;
  for (let i = 0; i < 4; i++) {
    const hk = computeHk({ ...input, fixedCostPerUnit, vk: guess }, settings);
    const next = (feeFixed + hk.total) / denom;
    if (vk !== null && Math.abs(next - vk) < 0.005) {
      vk = next;
      break;
    }
    vk = next;
    guess = next;
  }
  return vk;
}

/** Deckungsbeitrags-Marge (vor Fixkosten) bei einem VK, EK der Verkaufseinheit gegeben. */
export function contributionMarginForPrice(
  vk: number,
  input: Omit<HkInput, "vk" | "fixedCostPerUnit">,
  adRate: number,
  settings: CostSettingsValues
): number {
  if (!(vk > 0)) return 0;
  const hk = computeHk({ ...input, fixedCostPerUnit: 0, vk }, settings);
  const fees = computeEbayFees(vk, adRate, settings);
  const u = settings.umsatzsteuer;
  const ust = u ? vk * ustAnteil(u) : 0;
  return (vk - fees.total - ust - hk.total) / (vk * nettoFaktor(settings));
}

/** EK-Basis fuer jede Verlustrechnung: der aktuelle Einkaufspreis (current) hat Vorrang vor dem realisierten Durchschnitts-EK. `null` = kein EK bekannt. */
export function ekBasis(currentEk: number | null | undefined, realisedEk: number | null | undefined): number | null {
  if (currentEk != null && currentEk > 0) return currentEk;
  if (realisedEk != null && realisedEk > 0) return realisedEk;
  return null;
}

export interface VerlustgrenzeInput {
  /** Aktueller Einkaufspreis der Verkaufseinheit (bei Pack der Pack-EK); hat Vorrang. */
  currentEk?: number | null;
  /** Realisierter Durchschnitts-EK aus den Verkaeufen; nur, wenn kein aktueller EK vorliegt. */
  realisedEk?: number | null;
  kind: ItemKind;
  packSize?: number;
  /** Shopweite Mengen (Einschreiben-Satz, Verpackung, Einkaufs-Versand nach Volumen). */
  shop: ShopVolume | null;
  /** Effektiver Anzeigensatz dieses Angebots (`effectiveAdRate`); ohne Angabe der globale Satz `settings.adFeeRate`. */
  adRate?: number;
  /** Fixkostenanteil je Stueck (`fixedCostPerUnit`) mitrechnen = Vollkosten-Grenze. Ohne: Deckungsbeitrags-Grenze (vor Fixkosten). */
  fixedCostPerUnit?: number;
}

/**
 * EINE Verlustgrenze (Break-even-VK) fuer den ganzen Shop: der Preis, bei dem der Gewinn nach EK, Einkaufs-Versand, Versand, Verpackung,
 * Einschreiben, eBay-Gebuehren (Festbetrag je Bestellung, Anzeigen) und - mit Regelbesteuerung - Umsatzsteuer genau 0 ist. Alle Posten
 * kommen aus dem Kern; der EK ist current vor realisiert (`ekBasis`). Geschlossene Form wie `targetPriceForMargin` mit Marge 0.
 * `null`, wenn kein EK bekannt ist oder die Gebuehren 100 % des Preises auffressen. Ungerundet und ohne Preisboden: Aufrufer runden auf x,99.
 */
export function verlustgrenzeVk(input: VerlustgrenzeInput, settings: CostSettingsValues): number | null {
  const ek = ekBasis(input.currentEk, input.realisedEk);
  if (ek === null) return null;
  return targetPriceForMargin(
    { ek, kind: input.kind, packSize: input.packSize, shop: input.shop },
    0,
    input.adRate ?? settings.adFeeRate,
    settings,
    input.fixedCostPerUnit ?? 0
  );
}
