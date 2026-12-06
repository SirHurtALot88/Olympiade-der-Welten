import type { Umsatzsteuer } from "../tax/regime";
import { DEFAULT_AD_RATE } from "./ebayFees";

/**
 * Konfigurierbare Kostensaetze fuer die VK-Kalkulation (KONZEPT.md Abschnitt 7.3),
 * Default-Werte aus `VK Preis Kalkulator`, korrigiert gegen Chris' bestaetigte
 * Betriebszahlen (Stand 10/2026). Gespiegelt im Prisma-Model `CostSettings` —
 * dieses Modul haelt die Werte auch ohne DB-Zugriff bereit (z. B. fuer reine
 * Berechnungs-Tests).
 *
 * Betriebszahlen hinter den Defaults (von Chris bestaetigt, nicht raten):
 * - Stand 14.11.2026 laut eBay/Billbee: 2.481 Stueck in 1.658 Bestellungen seit 1.1. (Ø 1,50 Artikel/Bestellung), hochgerechnet ca. 2.850 Stueck
 *   in ca. 1.900 Bestellungen/Jahr (BETRIEBSZAHLEN.md; die aeltere Annahme 3.400 Stueck in 1.980 Bestellungen war zu hoch)
 * - 904 Einkaufsbestellungen/Jahr (hochgerechnet aus 753 Lexoffice-Belegen bis 31.10.2026, Ø 10,71 € je Beleg), Porto 1,15 € je Beleg
 * - Jahresfixkosten laut EUeR (Lexoffice) ca. 4.179 EUR: Abos 2.340 (eBay-Shop 1.140 + Billbee 840 +
 *   Lexoffice 360) + Verpackungslizenzen 50 + Sonstige 1.839 (Telekom 540, AfA 199, Beitraege 141,
 *   Steuerberatung 16, Zinsen 24, Raumkosten 919 — Raumkosten bucht Chris erst zum Jahresende)
 * - EUeR 2025: 1.994 Rechnungen, 24.181,19 EUR Umsatz; 2026 bis Q3: 1.277 Rechnungen, 18.158,31 EUR
 * - 100 Einschreiben-Marken (4 x 25, je 2,35 €) auf ca. 1.900 Bestellungen/Jahr = 5,3 % der Sendungen
 * - Steuer: bis 31.12.2026 Kleinunternehmer (§19 UStG), Brutto-Modell. Ab 01.01.2027 Regelbesteuerung (19 % USt, Vorsteuer):
 *   dann rechnet die Engine netto, sobald `umsatzsteuer` gesetzt ist (siehe `src/lib/tax/regime.ts`).
 */
export interface CostSettingsValues {
  /** Einkaufs-Porto je Einkaufsbestellung (Cardmarket-Beleg), EUR. Mit Kalkulation nach Volumen: x buyOrdersPerYear / verkaufte Stueck. */
  buyShippingUnderFive: number;
  /**
   * Rueckfall OHNE Verkaufsvolumen: Anteil des Einkaufs-Bestellportos, der je verkaufter Einheit einkalkuliert wird
   * (Chris: "ich kalkuliere beim einkauf den versand zu 50% ein"). 0.5 = 50 %.
   */
  buyShippingShareFactor: number;
  shippingSingle: number;
  shippingPack: number;
  /** Kosten je Einschreiben-Einwurf (Marke), EUR. Kommt aus der Porto-Karte (`orderShipping`), siehe `applyOrderShipping`. */
  registeredCostPerShipment: number;
  /** Warenkorb-Schwelle (EUR) ab der Chris mit Einschreiben versendet. Kommt aus der Porto-Karte (`orderShipping`). */
  registeredThreshold: number;
  /** Verbrauchte Einschreiben-Marken pro Jahr (Chris: ca. 100). */
  registeredStampsPerYear: number;
  packagingSingle: number;
  packagingPack: number;
  /** eBay-Shop, EUR pro JAHR (nicht pro Monat!). 95 EUR/Monat = 1140. */
  fixedYearlyEbayShop: number;
  /** Billbee, EUR pro JAHR. 70 EUR/Monat = 840. */
  fixedYearlyBillbee: number;
  /** Lexoffice, EUR pro JAHR. 30 EUR/Monat = 360. */
  fixedYearlyLexoffice: number;
  /** Verpackungslizenzen, EUR pro JAHR (echte Jahreskosten). */
  fixedYearlyPackagingLicense: number;
  /**
   * Sammelfeld: ALLE uebrigen volumenunabhaengigen Jahreskosten aus der EUeR
   * (EUR pro JAHR) — Telekommunikation, AfA, Beitraege/Gebuehren/Versicherungen,
   * Rechts-/Steuerberatung, Schuldzinsen, Raumkosten. Default 1.839 =
   * 540 + 199 + 141 + 16 + 24 + 919. Posten ohne eigenes Feld gehoeren HIER hinein,
   * sonst fehlen sie unsichtbar in der Fixkosten-Umlage.
   */
  fixedYearlyOther: number;
  ebayCommissionRate: number;
  ebayCommissionVat: number;
  ebayCommissionFixed: number;
  /**
   * Der EINE globale Anzeigensatz (Anteil vom Umsatz, netto, Durchschnitt ueber alle Verkaeufe): Einstellung `ebayAds`, Vorgabe 9,2 %
   * (siehe `DEFAULT_AD_RATE`). Gilt, wo ein Angebot keinen eigenen Satz (`AdRate`) hat.
   */
  adFeeRate: number;
  /** @deprecated Wird nicht mehr gelesen und nicht mehr angezeigt; der Lader setzt alle drei auf `adFeeRate`. Entfaellt, sobald viewModel.ts und marketComparison.ts auf `adFeeRate` stehen. */
  adFeeRateSingle: number;
  /** @deprecated siehe `adFeeRateSingle`. */
  adFeeRateMin: number;
  /** @deprecated siehe `adFeeRateSingle`. */
  adFeeRateGood: number;
  /**
   * Neue Kalkulation nach Volumen (Chris, 14.11.2026): Versand, Verpackung und Einkaufs-Versand sind JAHRESkosten, geteilt durch die
   * echten Stueck der letzten 365 Tage (wie die Fixkosten). false = alte feste Stueckwerte (Rueckfall und Test-Standard).
   */
  volumeBasedCosts: boolean;
  /** Porto Inland je Sendung: Standard (Brief) und Aufschlag-Stufe bei mehr Karten; Ausland bleibt aussen vor (Kaeufer zahlt 6,99 / 9,99). Kommt aus der Porto-Karte (`orderShipping`). */
  shippingDomesticLow: number;
  shippingDomesticHigh: number;
  /** Anteil der Sendungen zur teureren Stufe (0..1). */
  shippingHighShare: number;
  /** Ø Artikel je Verkaufsbestellung; wird beim Laden aus den Billbee-Verkaeufen der letzten 365 Tage ueberschrieben, sobald genug Bestellungen vorliegen. */
  itemsPerOrder: number;
  /** Verpackung und Transportmaterial gesamt, EUR pro JAHR (Versandtaschen, Toploader). */
  packagingYearly: number;
  /** Einkaufsbestellungen pro Jahr (Lexoffice-Belege hochgerechnet); Porto je Bestellung steht in buyShippingUnderFive. */
  buyOrdersPerYear: number;
  /**
   * Steuerliche Regel der Rechnung. NICHT gespeichert (kein Prisma-Feld, `saveCostSettings` laesst es weg), sondern je Aufruf gesetzt.
   * null/undefined = Kleinunternehmer-Modell wie bisher (alles brutto); gesetzt = Regelbesteuerung (Gebuehren und Selbstkosten netto,
   * Umsatzsteuer als eigener Posten, Marge auf den Nettoumsatz).
   */
  umsatzsteuer?: Umsatzsteuer | null;
}

export const DEFAULT_COST_SETTINGS: CostSettingsValues = {
  buyShippingUnderFive: 1.15,
  buyShippingShareFactor: 0.5,
  shippingSingle: 0.67,
  shippingPack: 0.5,
  registeredCostPerShipment: 2.35,
  registeredThreshold: 30,
  registeredStampsPerYear: 100,
  packagingSingle: 0.053,
  packagingPack: 0.062,
  fixedYearlyEbayShop: 1140,
  fixedYearlyBillbee: 840,
  fixedYearlyLexoffice: 360,
  fixedYearlyPackagingLicense: 50,
  fixedYearlyOther: 1839,
  ebayCommissionRate: 0.11,
  ebayCommissionVat: 0.19,
  ebayCommissionFixed: 0.45,
  adFeeRate: DEFAULT_AD_RATE,
  adFeeRateSingle: DEFAULT_AD_RATE,
  adFeeRateMin: DEFAULT_AD_RATE,
  adFeeRateGood: DEFAULT_AD_RATE,
  volumeBasedCosts: false,
  shippingDomesticLow: 0.95,
  shippingDomesticHigh: 1.1,
  shippingHighShare: 0.15,
  itemsPerOrder: 1.5,
  packagingYearly: 217,
  buyOrdersPerYear: 904,
};

/**
 * Standard im Betrieb: wie DEFAULT_COST_SETTINGS, aber mit der Kalkulation nach Volumen (Chris, 14.11.2026). Gilt, solange keine
 * Kostensaetze gespeichert sind, und entspricht den DB-Spaltenwerten der Migration. DEFAULT_COST_SETTINGS bleibt der alte Modus
 * (feste Stueckwerte), damit die Engine-Tests den Rueckfall weiter pruefen.
 */
export const LIVE_COST_SETTINGS: CostSettingsValues = { ...DEFAULT_COST_SETTINGS, volumeBasedCosts: true };

/**
 * Die EINE Porto-Quelle (Karte "Porto je Bestellung", `orderShipping`): setzt die Porto-Felder der Kostensaetze daraus.
 * Standardbrief -> Porto Inland Standard, hoehere Stufe und ihr Anteil, Einschreiben Einwurf -> Kosten je Marke, Einschreiben-Schwelle.
 */
export function applyOrderShipping(settings: CostSettingsValues, s: { domesticLetter: number; domesticLetterHigh: number; domesticHighShare: number; domesticRegistered: number; domesticRegisteredFrom: number }): CostSettingsValues {
  return {
    ...settings,
    shippingDomesticLow: s.domesticLetter,
    shippingDomesticHigh: s.domesticLetterHigh,
    shippingHighShare: s.domesticHighShare,
    registeredCostPerShipment: s.domesticRegistered,
    registeredThreshold: s.domesticRegisteredFrom,
  };
}

/** Kopie der Kostensaetze mit gesetzter (oder, mit null, entfernter) Umsatzsteuer-Regel. */
export function withUmsatzsteuer(settings: CostSettingsValues, u: Umsatzsteuer | null): CostSettingsValues {
  return { ...settings, umsatzsteuer: u };
}
