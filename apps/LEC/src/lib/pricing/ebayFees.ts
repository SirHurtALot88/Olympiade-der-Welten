import { berlinDayAndHour } from "../dailyRun";
import { umsatzsteuerAm } from "../tax/regime";
import type { CostSettingsValues } from "./costSettings";

/**
 * Gebuehren-Grundlage des Kostenkerns (eine Wahrheit fuer Sortiment, Bestellungen und Verkaufsfenster):
 * eBay-Verkaufsprovision (normal oder Aktion, Festbetrag JE BESTELLUNG), Anzeigensatz und Aktionsende. `costEngine.ts` baut darauf die
 * Stueckkosten, `orders/rating.ts` die Bestellung, `billbee/sync.ts` die Fenster. Keine Datenbank.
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

/** Vorgabe ohne gespeicherten Wert: 4,9 % + 0,10 € je Bestellung bis 31.03.2027 (die EINE Quelle fuer das Aktionsende, einstellbar in /einstellungen). */
export const DEFAULT_EBAY_PROMO: EbayPromo = { rate: 0.049, fixedPerOrder: 0.1, until: "2027-03-31" };

/** Beginn des Berliner Kalendertags `key` (YYYY-MM-DD) als Zeitpunkt in Millisekunden. */
function berlinDayStartMs(key: string): number {
  for (const off of ["+01:00", "+02:00"]) {
    const t = Date.parse(`${key}T00:00:00${off}`);
    if (Number.isFinite(t) && berlinDayAndHour(new Date(t)).day === key && berlinDayAndHour(new Date(t - 1)).day !== key) return t;
  }
  return Date.parse(`${key}T00:00:00+01:00`);
}

/** Der Tag nach `key` (YYYY-MM-DD), rein kalendarisch. */
function nextDayKey(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Letzter Moment der Aktion: `until` um 23:59:59 Europe/Berlin (also am 31.03.2027 in der Sommerzeit, UTC+2), als Millisekunden.
 * `null` ohne bekanntes Ende. Gerechnet als Beginn des Folgetages minus 1 ms, damit Sommer- und Winterzeit stimmen.
 */
export function promoEndMs(promo: EbayPromo | null | undefined): number | null {
  if (!promo?.until || !/^\d{4}-\d{2}-\d{2}$/.test(promo.until)) return null;
  const end = berlinDayStartMs(nextDayKey(promo.until)) - 1;
  return Number.isFinite(end) ? end : null;
}

/** Gilt die Aktion fuer diesen Zeitpunkt? Ohne Enddatum immer, sonst bis einschliesslich "until" 23:59:59 Berliner Zeit. */
export function promoApplies(promo: EbayPromo | null | undefined, at: Date): promo is EbayPromo {
  if (!promo) return false;
  if (!promo.until) return true;
  const end = promoEndMs(promo);
  return end === null ? true : at.getTime() <= end;
}

/**
 * Anzeigen (Basis-Anzeigen, nur beim Verkauf faellig). Gemessen im Test vom 02.12.2026 (docs/enterich-cards/ANZEIGEN_TEST_02_12.md):
 * tatsaechlicher Satz auf Anzeigen-Verkaeufe 9,96 % (551,28 € / 5.537,11 €, 90 Tage; 10,00 % in 31 Tagen), und 91,6 % (576 von 629, 90 Tage)
 * bis 93,8 % (228 von 243, 31 Tage) der Verkaeufe laufen ueber Anzeigen, im Schnitt rund 92 %.
 * Effektiver Satz auf den GANZEN Umsatz: 9,96 % x 92 % = 9,16 %, gerundet 9,2 %. Das ist die Vorgabe des globalen Satzes.
 */
export const AD_SALES_SHARE = 0.92;
export const DEFAULT_AD_RATE = 0.092;

/**
 * Effektiver Anzeigensatz (Anteil vom Umsatz, netto): der eingestellte Satz eines Angebots (`AdRate`, in Prozent, 2 bis 15) gilt nur fuer
 * die Verkaeufe ueber Anzeigen, also mal `AD_SALES_SHARE`. Ohne Satz je Angebot gilt der globale Satz (bereits ein Durchschnitt ueber alles).
 */
export function effectiveAdRate(offerPercent: number | null | undefined, globalRate: number): number {
  if (offerPercent != null && Number.isFinite(offerPercent) && offerPercent >= 0) return (offerPercent / 100) * AD_SALES_SHARE;
  return globalRate;
}

export interface CommissionOptions {
  /** Regelbesteuerung (Gebuehren netto) statt Kleinunternehmer (brutto mit 19 % Aufschlag). */
  regel: boolean;
  /** Anteil des Festbetrags: 1 = ganze Bestellung (Standard), 1/Stueck je Bestellung = je Stueck. */
  fixedShare?: number;
  /** Gilt die Aktion fuer diesen Verkauf? Dann Aktionssaetze statt der normalen Provision. */
  promo?: EbayPromo | null;
}

/** Verkaufsprovision (Provision + Festbetrag) auf einen Umsatz: normal 0,45 € + 11 %, in der Aktion 0,10 € + 4,9 % (netto). */
export function ebayCommission(revenue: number, settings: CostSettingsValues, o: CommissionOptions): { fee: number; kind: "aktion" | "normal" } {
  const vat = 1 + settings.ebayCommissionVat;
  const share = o.fixedShare ?? 1;
  if (o.promo) {
    const net = o.promo.fixedPerOrder * share + revenue * o.promo.rate;
    return { fee: o.regel ? net : net * vat, kind: "aktion" };
  }
  const fixed = settings.ebayCommissionFixed * share;
  if (o.regel) return { fee: fixed / vat + revenue * settings.ebayCommissionRate, kind: "normal" };
  return { fee: fixed + revenue * settings.ebayCommissionRate * vat, kind: "normal" };
}

/**
 * eBay-Gebuehr der ganzen Bestellung. Bis 31.12.2026 brutto (mit Umsatzsteuer-Aufschlag, wie das Kostenmodell sie fuer Kleinunternehmer
 * rechnet), ab 01.01.2027 (nach `placedAt`) NETTO: der Fixbetrag 0,45 gilt als brutto und wird /1,19 genommen, die Aktion ist schon netto.
 */
export function orderFee(revenue: number, settings: CostSettingsValues, placedAt: Date, promo?: EbayPromo | null): { fee: number; kind: "aktion" | "normal" } {
  return ebayCommission(revenue, settings, { regel: umsatzsteuerAm(placedAt) !== null, promo: promoApplies(promo, placedAt) ? promo : null });
}

/** Eine verkaufte Position fuer die Gebuehr im Verkaufsfenster. */
export interface FeeSale {
  /** Schluessel der Auswertung (normalisierter Artikelname). */
  key: string;
  soldAt: Date;
  qty: number;
  /** Preis je Stueck, brutto. */
  unitPrice: number;
  /** Bestellnummer; Positionen ohne Nummer zaehlen je als eigene Bestellung. */
  orderRef: string | null;
  /** Effektiver Anzeigensatz dieser Position (Anteil), siehe `effectiveAdRate`. */
  adRate: number;
}

/**
 * Gebuehr je Position (Provision + Anzeigen) im Kleinunternehmer-Brutto-Mass, mit DERSELBEN Rechnung wie die Bestellseiten: der Festbetrag
 * einmal je Bestellung (nicht je Stueck), die Aktion nach dem Bestellzeitpunkt, die Anzeigen auf den Positionsumsatz. Die Provision der
 * Bestellung wird nach Umsatzanteil auf die Positionen verteilt. Ab 2027 ist die Netto-Gebuehr genau brutto / 1,19 (so rechnet auch die
 * Fensterplanung), darum ist hier immer brutto gerechnet. Ergebnis in derselben Reihenfolge wie `sales`.
 */
export function saleFees(sales: ReadonlyArray<FeeSale>, settings: CostSettingsValues, promo: EbayPromo | null): number[] {
  const vat = 1 + settings.ebayCommissionVat;
  const byOrder = new Map<string, number[]>();
  sales.forEach((s, i) => {
    const key = s.orderRef ?? `#${i}`;
    (byOrder.get(key) ?? byOrder.set(key, []).get(key)!).push(i);
  });
  const out = new Array<number>(sales.length).fill(0);
  for (const idx of byOrder.values()) {
    const revenue = idx.reduce((s, i) => s + sales[i].qty * sales[i].unitPrice, 0);
    const placedAt = sales[idx[0]].soldAt;
    const commission = ebayCommission(revenue, settings, { regel: false, promo: promoApplies(promo, placedAt) ? promo : null }).fee;
    for (const i of idx) {
      const line = sales[i].qty * sales[i].unitPrice;
      out[i] = (revenue > 0 ? (commission * line) / revenue : commission / idx.length) + line * sales[i].adRate * vat;
    }
  }
  return out;
}

/**
 * Summe der Gebuehren (`saleFees`) je Fenster und Schluessel: ein Verkauf zaehlt in jedem Fenster, das nicht nach ihm beginnt
 * (dieselbe Regel wie das Abbilden der Bestellungen auf die Fenster 30/90/365/Gesamt).
 */
/**
 * Vom Käufer gezahlter Versand je Fenster und Artikel, getrennt nach Steuer-Regel des Verkaufsdatums (vor / ab 01.01.2027).
 * Gleiche Fensterlogik wie `windowFeeTotals`; der Versand ist im Nettoumsatz Einnahme, das Porto steht getrennt in den Kosten.
 */
export function windowShippingTotals<W extends string>(
  windows: ReadonlyArray<{ window: W; windowFrom: Date }>,
  sales: ReadonlyArray<{ key: string; soldAt: Date; shipping: number }>
): Map<W, Map<string, { klein: number; regel: number }>> {
  const out = new Map<W, Map<string, { klein: number; regel: number }>>();
  for (const w of windows) {
    const byKey = new Map<string, { klein: number; regel: number }>();
    for (const s of sales) {
      if (s.soldAt < w.windowFrom || !(s.shipping > 0)) continue;
      const cur = byKey.get(s.key) ?? { klein: 0, regel: 0 };
      if (umsatzsteuerAm(s.soldAt)) cur.regel += s.shipping;
      else cur.klein += s.shipping;
      byKey.set(s.key, cur);
    }
    out.set(w.window, byKey);
  }
  return out;
}

export function windowFeeTotals<W extends string>(
  windows: ReadonlyArray<{ window: W; windowFrom: Date }>,
  sales: ReadonlyArray<Pick<FeeSale, "key" | "soldAt">>,
  fees: ReadonlyArray<number>
): Map<W, Map<string, number>> {
  const out = new Map<W, Map<string, number>>();
  for (const w of windows) {
    const byKey = new Map<string, number>();
    sales.forEach((s, i) => {
      if (s.soldAt < w.windowFrom) return;
      byKey.set(s.key, (byKey.get(s.key) ?? 0) + fees[i]);
    });
    out.set(w.window, byKey);
  }
  return out;
}
