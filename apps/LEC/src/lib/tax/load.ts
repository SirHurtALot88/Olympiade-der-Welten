import type { PrismaClient } from "@prisma/client";
import { dayKey, startOfBerlinDay } from "../orders/days";
import { loadOrdersContext, viewOrder, ORDER_INCLUDE } from "../orders/view";
import { quoteRow, type QuoteRow } from "./belegquote";
import { computeQuarter, quarterOfDay, regionOf, quarterRange, type QuarterId, type QuarterTax, type TaxOrder } from "./quarter";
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

/** Bestellungen eines Zeitraums (Berliner Tage, einschließlich) in der Form, die die Steuer braucht. */
export async function loadTaxOrders(prisma: PrismaClient, from: string, to: string): Promise<TaxOrder[]> {
  const ctx = await loadOrdersContext(prisma);
  const end = new Date(startOfBerlinDay(to).getTime() + 36 * 3_600_000);
  const rows = await prisma.shopOrder.findMany({ where: { excluded: false, placedAt: { gte: startOfBerlinDay(from), lt: end } }, include: ORDER_INCLUDE });
  return rows
    .map((r) => viewOrder(r, ctx))
    .map((o) => ({ day: dayKey(o.placedAt), revenue: o.rating.revenue, shipping: o.rating.shippingIncome ?? 0, ebayFees: o.rating.fee + o.rating.adFee, country: o.country }))
    .filter((o) => o.day >= from && o.day <= to);
}

export async function loadQuarterTax(prisma: PrismaClient, id: QuarterId): Promise<QuarterTax> {
  const { from, to } = quarterRange(id);
  const [orders, vouchers] = await Promise.all([loadTaxOrders(prisma, from, to), prisma.taxVoucher.findMany({ where: { day: { gte: from, lte: to } } })]);
  return computeQuarter(id, orders, vouchers);
}

/** EU-Privatkunden im Kalenderjahr bis heute (Lieferschwelle 10.000 €). */
export async function euYearGross(prisma: PrismaClient, year: number): Promise<number> {
  const orders = await loadTaxOrders(prisma, `${year}-01-01`, `${year}-12-31`);
  return Math.round(orders.filter((o) => regionOf(o.country) === "eu").reduce((s, o) => s + o.revenue + o.shipping, 0) * 100) / 100;
}

export const currentQuarter = (now: Date = new Date()): QuarterId => quarterOfDay(dayKey(now.toISOString()));

/** Belegquote je Monat eines Jahres: Händler-Belege (brutto) gegen den Wareneinkauf der EÜR, dazu der Wareneinkauf des Vorjahres. */
export async function loadBelegquote(prisma: PrismaClient, year: number): Promise<{ rows: QuoteRow[]; wareneinkaufVorjahr: number }> {
  const [vouchers, euer, euerVorjahr] = await Promise.all([
    prisma.taxVoucher.findMany({ where: { kind: "haendler", day: { gte: `${year}-01-01`, lte: `${year}-12-31` } }, select: { day: true, amount: true } }),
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
 * `forecastWare`: Wareneinkauf je Monat aus dem Forecast (12 Werte), ersetzt Monate ohne EÜR-Eintrag; `vstWE`: Annahme in Prozent;
 * `faktorFuer`: Hochrechnungsfaktor für das laufende Quartal (sonst 1).
 */
export async function loadDifferenzJahr(
  prisma: PrismaClient,
  year: number,
  forecastWare: number[],
  vstWE: number,
  faktorFuer: (t: QuarterTax) => number,
): Promise<DifferenzJahr> {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  const [orders, vouchers, euer] = await Promise.all([
    loadTaxOrders(prisma, from, to),
    prisma.taxVoucher.findMany({ where: { day: { gte: from, lte: to } } }),
    prisma.euerMonat.findMany({ where: { jahr: year }, select: { monat: true, wareneinkauf: true } }),
  ]);
  const quartale = [1, 2, 3, 4].map((q) => {
    const id: QuarterId = { year, q };
    const echt = computeQuarter(id, orders, vouchers);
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
      vstWE,
      faktor: faktorFuer(echt),
    });
  });
  return summiereJahr(quartale);
}
