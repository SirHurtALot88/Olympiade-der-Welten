import type { PrismaClient } from "@prisma/client";
import { loadActiveCostSettings } from "../dashboard/queries";
import { abschlussHolen, bestellFingerabdruck, hash, kostenFingerabdruck } from "../cache/abschluss";
import { dayKey, startOfBerlinDay } from "../orders/days";
import { loadOrdersContext, viewOrder, ORDER_INCLUDE } from "../orders/view";
import { quoteRow, type QuoteRow } from "./belegquote";
import { computeQuarter, ebayVorsteuer, ebayVstFaktor, quarterOfDay, regionOf, quarterRange, type QuarterId, type QuarterTax, type TaxOrder } from "./quarter";
import { umsatzsteuerAm, REGEL_UST, REGELBESTEUERUNG_AB } from "./regime";
import { loadDiffJeBestellung } from "./diffJeBestellung";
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

/** Bestellungen eines Zeitraums (Berliner Tage, einschließlich) in der Form, die die Steuer braucht, ohne Zwischenspeicher. */
const liveLaeuft = new WeakMap<PrismaClient, Map<string, Promise<TaxOrder[]>>>();
/**
 * Gleichzeitige Aufrufe mit demselben Zeitraum teilen sich EINE Rechnung (die Steuerseite fragt das laufende Quartal dreimal gleichzeitig:
 * Quartal, EU-Schwelle, Differenzbesteuerung). Der Eintrag verschwindet, sobald die Rechnung fertig ist: nichts bleibt veraltet stehen.
 */
export function loadTaxOrdersLive(prisma: PrismaClient, from: string, to: string): Promise<TaxOrder[]> {
  let m = liveLaeuft.get(prisma);
  if (!m) liveLaeuft.set(prisma, (m = new Map()));
  const key = `${from}|${to}`;
  const laeuft = m.get(key);
  if (laeuft) return laeuft;
  const p = loadTaxOrdersLiveEinmal(prisma, from, to).finally(() => m!.delete(key));
  m.set(key, p);
  return p;
}

async function loadTaxOrdersLiveEinmal(prisma: PrismaClient, from: string, to: string): Promise<TaxOrder[]> {
  const ctx = await loadOrdersContext(prisma);
  const end = new Date(startOfBerlinDay(to).getTime() + 36 * 3_600_000);
  const rows = await prisma.shopOrder.findMany({ where: { excluded: false, OR: [{ placedAt: { gte: startOfBerlinDay(from), lt: end } }, { shippedAt: { gte: startOfBerlinDay(from), lt: end } }] }, include: ORDER_INCLUDE });
  return rows
    .map((r) => viewOrder(r, ctx))
    // Privatverkäufe (Chris, 23.12.2026) sind kein Gewerbeumsatz: nicht in die Steuer.
    .filter((o) => !o.privat)
    .map((o) => {
      const fees = o.rating.fee + o.rating.adFee;
      // R1: ab 2027 sind die Gebühren im Kostenmodell netto (Vorsteuer = netto × 19 %), davor brutto (brutto × 19/119).
      // R9: Steuertag = Lieferdatum, sobald Billbee eines liefert (steuerTag); bis dahin das Bestelldatum.
      return { ref: o.ref, day: steuerTag(o.placedAt, o.shippedAt), revenue: o.rating.revenue, shipping: o.rating.shippingIncome ?? 0, ebayFees: fees, ebayVst: ebayVorsteuer(fees, umsatzsteuerAm(new Date(o.placedAt)) !== null), country: o.country };
    })
    .filter((o) => o.day >= from && o.day <= to);
}

const pad = (n: number) => String(n).padStart(2, "0");
const letzterTag = (year: number, month: number) => `${year}-${pad(month)}-${pad(new Date(Date.UTC(year, month, 0)).getUTCDate())}`;
const TAGE36 = 36 * 3_600_000;

/**
 * Wie `loadTaxOrdersLive`, aber abgeschlossene volle Quartale kommen aus dem Zwischenspeicher (`lib/cache/abschluss.ts`, Fingerabdruck aus den
 * Bestellungen des Quartals und den Kostenannahmen); nur das laufende Quartal und Randstücke werden live gerechnet. `neu` rechnet alles neu
 * (Nachtlauf). Das Ergebnis ist dasselbe wie live, nur schneller (Review 13.12.2026: EU-Schwelle und Differenzjahr riefen die Rechnung je Jahr auf).
 */
export async function loadTaxOrders(prisma: PrismaClient, from: string, to: string, opts: { heute?: string; neu?: boolean } = {}): Promise<TaxOrder[]> {
  const heute = opts.heute ?? dayKey(new Date().toISOString());
  const out: TaxOrder[] = [];
  let kostenFp: string | null = null;
  let cur = from;
  while (cur <= to) {
    const y = Number(cur.slice(0, 4));
    const q = Math.floor((Number(cur.slice(5, 7)) - 1) / 3) + 1;
    const qVon = `${y}-${pad((q - 1) * 3 + 1)}-01`;
    const qBis = letzterTag(y, q * 3);
    const segBis = qBis < to ? qBis : to;
    if (cur === qVon && segBis === qBis && qBis < heute) {
      kostenFp ??= await kostenFingerabdruck(prisma);
      const bFp = await bestellFingerabdruck(prisma, startOfBerlinDay(qVon), new Date(startOfBerlinDay(qBis).getTime() + TAGE36));
      out.push(...(await abschlussHolen(prisma, `steuer-bestellungen-v2:${y}-Q${q}`, hash([kostenFp, bFp]), () => loadTaxOrdersLive(prisma, qVon, qBis), opts.neu)));
    } else {
      out.push(...(await loadTaxOrdersLive(prisma, cur, segBis)));
    }
    cur = new Date(Date.parse(`${segBis}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  }
  // Töpfe (Differenzbesteuerung ab 2027) kommen immer frisch aus der Zuteilung, nie aus dem Zwischenspeicher: die Lose ändern sich auch nach dem Quartal (Erstattung, EK-Nachtrag).
  if (to >= REGELBESTEUERUNG_AB) {
    const diff = await loadDiffJeBestellung(prisma, out.filter((o) => o.ref && o.day >= REGELBESTEUERUNG_AB).map((o) => o.ref!));
    return out.map((o) => {
      const { diff: _alt, ...rest } = o;
      const d = o.ref ? diff.get(o.ref) : undefined;
      return d ? { ...rest, diff: d } : rest;
    });
  }
  return out;
}

export async function loadQuarterTax(prisma: PrismaClient, id: QuarterId, today?: string): Promise<QuarterTax> {
  const { from, to } = quarterRange(id);
  const [orders, vouchers, cs] = await Promise.all([loadTaxOrders(prisma, from, to), prisma.taxVoucher.findMany({ where: { day: { gte: from, lte: to } } }), loadActiveCostSettings(prisma)]);
  const ebayVstFaktor = await loadEbayVstFaktor(prisma, id, cs.fixedYearlyEbayShop, today);
  return computeQuarter(id, orders, vouchers, { shopAboJahr: cs.fixedYearlyEbayShop, today, ebayVstFaktor });
}

/**
 * Aufschlag auf die geschätzte eBay-Vorsteuer aus den echten eBay-Rechnungen der letzten abgeschlossenen Monate (bis 6 Monate vor dem Quartal bis heute):
 * Rechnung gegen Schätzung aus den Bestellungen plus Abo. Vorsichtig (kleinster Wert, 1 bis 1,5), ohne Rechnung 1.
 */
export async function loadEbayVstFaktor(prisma: PrismaClient, id: QuarterId, shopAboJahr: number, today?: string): Promise<number> {
  const heute = today ?? dayKey(new Date().toISOString());
  const { from } = quarterRange(id);
  const ab = new Date(Date.parse(`${from}T12:00:00Z`) - 190 * 86_400_000).toISOString().slice(0, 10);
  const ebayBelege = await prisma.taxVoucher.findMany({ where: { kind: "ebay", day: { gte: ab, lte: heute } }, select: { day: true, amount: true, rate: true } });
  const monate = [...new Set(ebayBelege.map((v) => v.day.slice(0, 7)))].filter((m) => `${m}-31` < heute);
  if (monate.length === 0) return 1;
  const bis = monate.reduce((a, b) => (a > b ? a : b));
  const von = monate.reduce((a, b) => (a < b ? a : b));
  const orders = await loadTaxOrders(prisma, `${von}-01`, `${bis}-31`.replace(/-31$/, `-${new Date(Date.UTC(Number(bis.slice(0, 4)), Number(bis.slice(5, 7)), 0)).getUTCDate()}`));
  const abo = shopAboJahr > 0 ? (shopAboJahr / 12) * (19 / 119) : 0;
  return ebayVstFaktor(
    monate.map((m) => ({
      beleg: ebayBelege.filter((v) => v.day.startsWith(m)).reduce((s, v) => s + (v.amount * (v.rate / 100)) / (1 + v.rate / 100), 0),
      schaetzung: orders.filter((o) => o.day.startsWith(m)).reduce((s, o) => s + (o.ebayVst ?? o.ebayFees * (19 / 119)), 0) + abo,
    })),
  );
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
    const vst = monate.flatMap(mitRechnung).filter((v) => !v.rechnungFehlt).reduce((s, v) => s + (v.amount * (v.rate / 100)) / (1 + v.rate / 100), 0);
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
