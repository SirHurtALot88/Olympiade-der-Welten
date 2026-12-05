import type { PrismaClient } from "@prisma/client";
import { loadActiveCostSettings } from "../dashboard/queries";
import { dayKey, startOfBerlinDay } from "../orders/days";
import { loadOrdersContext, viewOrder, ORDER_INCLUDE } from "../orders/view";
import { quoteRow, type QuoteRow } from "./belegquote";
import { computeQuarter, ebayVorsteuer, quarterOfDay, regionOf, quarterRange, type QuarterId, type QuarterTax, type TaxOrder } from "./quarter";
import { umsatzsteuerAm, REGEL_UST } from "./regime";
import { differenzQuartal, summiereJahr, type DifferenzJahr } from "./differenz";

const FILED_KEY = "taxFiled";

/** Abgegebene Voranmeldungen: Quartal ("2027-Q1") → Tag der Abgabe. */
export async function loadFiled(prisma: PrismaClient): Promise<Record<string, string>> {
  const row = await prisma.appSetting.findUnique({ where: { key: FILED_KEY } });
  try {
    const v = row ? (JSON.parse(row.value) as unknown) : {};
    return v && typeof v === "object" ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export async function saveFiled(prisma: PrismaClient, key: string, day: string | null): Promise<void> {
  const cur = await loadFiled(prisma);
  if (day) cur[key] = day;
  else delete cur[key];
  const value = JSON.stringify(cur);
  await prisma.appSetting.upsert({ where: { key: FILED_KEY }, update: { value }, create: { key: FILED_KEY, value } });
}

/**
 * Steuertag einer Bestellung (R9): das Lieferdatum entscheidet über den Steuersatz (Plan 1.7). Das Versanddatum (Billbee `ShippedAt`, `ShopOrder.shippedAt`)
 * gilt als Lieferdatum; ohne eines (noch nicht versandt) das Bestelldatum.
 */
export function steuerTag(placedAt: string, lieferdatum?: string | null): string {
  return dayKey(lieferdatum ?? placedAt);
}

/** Bestellungen eines Zeitraums (Berliner Tage, einschließlich) in der Form, die die Steuer braucht. */
export async function loadTaxOrders(prisma: PrismaClient, from: string, to: string): Promise<TaxOrder[]> {
  const ctx = await loadOrdersContext(prisma);
  const end = new Date(startOfBerlinDay(to).getTime() + 36 * 3_600_000);
  const rows = await prisma.shopOrder.findMany({ where: { excluded: false, OR: [{ placedAt: { gte: startOfBerlinDay(from), lt: end } }, { shippedAt: { gte: startOfBerlinDay(from), lt: end } }] }, include: ORDER_INCLUDE });
  return rows
    .map((r) => viewOrder(r, ctx))
    .map((o) => {
      const fees = o.rating.fee + o.rating.adFee;
      // R1: ab 2027 sind die Gebühren im Kostenmodell netto (Vorsteuer = netto × 19 %), davor brutto (brutto × 19/119).
      // R9: Steuertag = Lieferdatum, sobald Billbee eines liefert (steuerTag); bis dahin das Bestelldatum.
      return { day: steuerTag(o.placedAt, o.shippedAt), revenue: o.rating.revenue, shipping: o.rating.shippingIncome ?? 0, ebayFees: fees, ebayVst: ebayVorsteuer(fees, umsatzsteuerAm(new Date(o.placedAt)) !== null), country: o.country };
    })
    .filter((o) => o.day >= from && o.day <= to);
}

export async function loadQuarterTax(prisma: PrismaClient, id: QuarterId, today?: string): Promise<QuarterTax> {
  const { from, to } = quarterRange(id);
  const [orders, vouchers, cs] = await Promise.all([loadTaxOrders(prisma, from, to), prisma.taxVoucher.findMany({ where: { day: { gte: from, lte: to } } }), loadActiveCostSettings(prisma)]);
  return computeQuarter(id, orders, vouchers, { shopAboJahr: cs.fixedYearlyEbayShop, today });
}

/**
 * Bestellungen vom 29. bis 31.12.2026: Gehen sie erst im Januar raus, ist die Lieferung 2027 steuerpflichtig (R9, Plan 1.7), LEC rechnet sie
 * nach Bestelldatum noch als Kleinunternehmer-Umsatz 2026. Für den Hinweis auf der Steuerseite.
 */
export async function loadJahreswechselHinweis(prisma: PrismaClient): Promise<{ orders: number; gross: number }> {
  const orders = await loadTaxOrders(prisma, "2026-12-29", "2026-12-31");
  return { orders: orders.length, gross: Math.round(orders.reduce((s, o) => s + o.revenue + o.shipping, 0) * 100) / 100 };
}

/** EU-Privatkunden im Kalenderjahr bis heute (Lieferschwelle 10.000 €). */
export async function euYearGross(prisma: PrismaClient, year: number): Promise<number> {
  const orders = await loadTaxOrders(prisma, `${year}-01-01`, `${year}-12-31`);
  return Math.round(orders.filter((o) => regionOf(o.country) === "eu").reduce((s, o) => s + o.revenue + o.shipping, 0) * 100) / 100;
}

export const currentQuarter = (now: Date = new Date()): QuarterId => quarterOfDay(dayKey(now.toISOString()));

/**
 * Belegquote je Monat eines Jahres: Händler- und Display-Belege (brutto, R6) gegen den Wareneinkauf der EÜR (ab 2027 netto, R7),
 * dazu der Wareneinkauf des Vorjahres.
 */
export async function loadBelegquote(prisma: PrismaClient, year: number): Promise<{ rows: QuoteRow[]; wareneinkaufVorjahr: number }> {
  const [vouchers, euer, euerVorjahr] = await Promise.all([
    prisma.taxVoucher.findMany({ where: { kind: { in: ["haendler", "display"] }, day: { gte: `${year}-01-01`, lte: `${year}-12-31` } }, select: { day: true, amount: true } }),
    prisma.euerMonat.findMany({ where: { jahr: year }, select: { monat: true, wareneinkauf: true } }),
    prisma.euerMonat.findMany({ where: { jahr: year - 1 }, select: { wareneinkauf: true } }),
  ]);
  const rows = Array.from({ length: 12 }, (_, m) => {
    const month = `${year}-${String(m + 1).padStart(2, "0")}`;
    const haendler = vouchers.filter((v) => v.day.startsWith(month)).reduce((s, v) => s + v.amount, 0);
    const ware = euer.find((e) => e.monat === m)?.wareneinkauf;
    return quoteRow({ month, haendler: Math.round(haendler * 100) / 100, wareneinkauf: ware ?? null });
  });
  return { rows, wareneinkaufVorjahr: euerVorjahr.reduce((s, e) => s + e.wareneinkauf, 0) };
}

/**
 * Schattenrechnung Differenzbesteuerung für die vier Quartale eines Jahres (nur Anzeige, nichts wird gebucht).
 * `forecastWare`: Wareneinkauf je Monat aus dem Forecast (12 Werte), ersetzt Monate ohne EÜR-Eintrag; ohne Belege gilt die eine
 * Belegquote-Annahme `REGEL_UST.ekMitRechnung`; `faktorFuer`: Hochrechnungsfaktor für das laufende Quartal (sonst 1).
 */
export async function loadDifferenzJahr(
  prisma: PrismaClient,
  year: number,
  forecastWare: number[],
  faktorFuer: (t: QuarterTax) => number,
  today?: string,
): Promise<DifferenzJahr> {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  const [orders, vouchers, euer, cs] = await Promise.all([
    loadTaxOrders(prisma, from, to),
    prisma.taxVoucher.findMany({ where: { day: { gte: from, lte: to } } }),
    prisma.euerMonat.findMany({ where: { jahr: year }, select: { monat: true, wareneinkauf: true } }),
    loadActiveCostSettings(prisma),
  ]);
  const quartale = [1, 2, 3, 4].map((q) => {
    const id: QuarterId = { year, q };
    const echt = computeQuarter(id, orders, vouchers, { shopAboJahr: cs.fixedYearlyEbayShop, today });
    const monate = [0, 1, 2].map((i) => (q - 1) * 3 + i);
    const mitRechnung = (m: number) => vouchers.filter((v) => (v.kind === "haendler" || v.kind === "display") && v.day.startsWith(`${year}-${String(m + 1).padStart(2, "0")}`));
    const belege = monate.map((m) => mitRechnung(m).reduce((s, v) => s + v.amount, 0));
    const vst = monate.flatMap(mitRechnung).reduce((s, v) => s + (v.amount * (v.rate / 100)) / (1 + v.rate / 100), 0);
    return differenzQuartal({
      id,
      echt,
      euerWare: monate.map((m) => euer.find((e) => e.monat === m)?.wareneinkauf ?? null),
      forecastWare: monate.map((m) => forecastWare[m] ?? 0),
      belegeMitRechnung: belege,
      vorsteuerAusBelegen: vst,
      qAnnahme: REGEL_UST.ekMitRechnung,
      faktor: faktorFuer(echt),
    });
  });
  return summiereJahr(quartale);
}
