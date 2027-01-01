import type { PrismaClient } from "@prisma/client";
import { buyerFingerprint, type OrderMeta, type SaleRow } from "../billbee/map";
import { normalizeArticleName } from "../parsing/name";
import { dayKey } from "../orders/days";
import { istNurDatum, persistShopOrders, resolveSalesToArticles, type ResolvedSale } from "../orders/persist";
import { getAccessToken } from "./oauth";
import { ziehBestandFuerNeueEbayBestellungen } from "../orders/ebayOffen";
import { zusammengefuehrteRefs } from "../orders/zusammengefuehrt";

/**
 * Bestellungen direkt aus eBay (Chris 09.12.2026: „kann man Verkäufe für die Bestellungen jetzt auch direkt aus eBay ziehen statt auf Billbee
 * zu warten? … ja, wenn das geht, bitte aus eBay holen“). Fulfillment-Schnittstelle `GET /sell/fulfillment/v1/order`, nur lesend (Recht
 * `sell.fulfillment.readonly`, kostenlos). Zugleich der Notweg für die Abschaltung der alten eBay-Schnittstellen bei Billbee (30.06.2027).
 *
 * Regeln:
 * - Billbee bleibt maßgeblich: eine Bestellung, die es in LEC schon gibt (gleiche Bestellnummer, Billbee nutzt die eBay-Nummer wie
 *   „16-15356-57206“), fasst dieser Abruf nicht an. Kommt sie später über Billbee, überschreibt Billbee Positionen und Angaben, und die
 *   Einzelverkäufe aus eBay (`source: "ebay-api"`) werden durch die aus Billbee ersetzt.
 * - Stornierte eBay-Bestellungen werden nicht angelegt; eine nur aus eBay angelegte, inzwischen stornierte Bestellung wird entfernt.
 * - Keine Käuferdaten: gespeichert werden nur Lieferland, Versandkosten, Positionen.
 * - Den Bestand der Artikel einer NEUEN Bestellung zieht LEC sofort ab (Chris 20.12.2026); danach gilt wieder der Billbee-Stand (Billbee bucht dasselbe ab).
 */

export const EBAY_ORDER_SOURCE = "ebay-api";
export const EBAY_ORDERS_URL = "https://api.ebay.com/sell/fulfillment/v1/order";
/** So weit zurück fragt jeder Abruf (Billbee übernimmt ältere ohnehin). */
export const EBAY_ORDERS_TAGE = 2;

type FetchFn = typeof fetch;

interface Betrag {
  value?: string;
  currency?: string;
}

export interface EbayLineItem {
  legacyItemId?: string;
  sku?: string;
  title?: string;
  quantity?: number;
  lineItemCost?: Betrag;
  /** Erstattungen dieser Position (Erstattungen, 29.12.2026). */
  refunds?: { amount?: Betrag; refundDate?: string }[];
}

export interface EbayOrder {
  orderId?: string;
  legacyOrderId?: string;
  creationDate?: string;
  orderFulfillmentStatus?: string;
  cancelStatus?: { cancelState?: string };
  pricingSummary?: { deliveryCost?: Betrag; total?: Betrag };
  /** Erstattungen an den Käufer (Erstattungen, 29.12.2026). */
  paymentSummary?: { refunds?: { amount?: Betrag; refundDate?: string; refundStatus?: string }[]; totalDueSeller?: Betrag };
  fulfillmentStartInstructions?: { shippingStep?: { shipTo?: { contactAddress?: { countryCode?: string; postalCode?: string }; fullName?: string } } }[];
  lineItems?: EbayLineItem[];
}

const zahl = (b: Betrag | undefined): number | null => {
  const v = b?.value != null ? Number(b.value) : NaN;
  return Number.isFinite(v) ? v : null;
};

/** Storniert oder Storno angefragt und durch: zählt nicht als Verkauf. */
export const istStorniert = (o: EbayOrder): boolean => {
  const s = o.cancelStatus?.cancelState;
  return s === "CANCELED" || s === "CANCELLED";
};

export interface EbayZeile extends SaleRow {
  legacyItemId: string | null;
}

/** Reine Umrechnung: Positionen (eine je Bestellposition) und Angaben je Bestellung; stornierte getrennt. */
export function ebayBestellungen(orders: EbayOrder[]): { zeilen: EbayZeile[]; meta: Map<string, OrderMeta>; storniert: string[] } {
  const zeilen: EbayZeile[] = [];
  const meta = new Map<string, OrderMeta>();
  const storniert: string[] = [];
  for (const o of orders) {
    const ref = o.orderId ?? o.legacyOrderId;
    const soldAt = new Date(o.creationDate ?? "");
    if (!ref || Number.isNaN(soldAt.getTime())) continue;
    if (istStorniert(o)) {
      storniert.push(ref);
      continue;
    }
    for (const li of o.lineItems ?? []) {
      const qty = li.quantity ?? 0;
      const title = (li.title ?? "").trim();
      const summe = zahl(li.lineItemCost);
      if (!title || !(qty > 0) || summe == null) continue;
      zeilen.push({
        nameRaw: title,
        nameNormalized: normalizeArticleName(title).normalized,
        soldAt,
        qty,
        unitPrice: Math.round((summe / qty) * 100) / 100,
        orderRef: ref,
        legacyItemId: li.legacyItemId ?? null,
      });
    }
    const shipTo = o.fulfillmentStartInstructions?.[0]?.shippingStep?.shipTo;
    const land = shipTo?.contactAddress?.countryCode;
    meta.set(ref, { country: land ? land.toUpperCase() : null, shippingPaid: zahl(o.pricingSummary?.deliveryCost), state: null, shippedAt: null, buyer: buyerFingerprint(shipTo?.fullName, shipTo?.contactAddress?.postalCode) });
  }
  return { zeilen, meta, storniert };
}

/** Alle Bestellungen seit `since` (Seiten zu 200). */
export async function holeEbayBestellungen(token: string, since: Date, fetchFn: FetchFn = fetch, maxSeiten = 10): Promise<EbayOrder[]> {
  const out: EbayOrder[] = [];
  let url: string | null = `${EBAY_ORDERS_URL}?filter=${encodeURIComponent(`creationdate:[${since.toISOString()}..]`)}&limit=200`;
  for (let i = 0; url && i < maxSeiten; i++) {
    const res: Response = await fetchFn(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`eBay-Bestellungen: HTTP ${res.status}${res.status === 403 ? " (fehlt das Recht „Bestellungen lesen“? Dann einmal neu mit eBay verbinden)" : ""} ${text.slice(0, 200)}`);
    }
    const body = (await res.json()) as { orders?: EbayOrder[]; next?: string };
    out.push(...(body.orders ?? []));
    url = body.next ?? null;
  }
  return out;
}

export interface EbayOrdersReport {
  geholt: number;
  neu: string[];
  schonDa: number;
  storniertEntfernt: number;
  ohneArtikel: number;
}

/**
 * Holt die eBay-Bestellungen der letzten Tage und legt nur die an, die LEC noch nicht kennt (samt Einzelverkäufen `ebay-api`). Danach
 * räumt er auf: Einzelverkäufe aus eBay, deren Bestellung Billbee inzwischen geliefert hat, fallen weg (keine Doppelzählung).
 */
export async function syncEbayOrders(prisma: PrismaClient, opts: { fetchFn?: FetchFn; now?: Date; token?: string } = {}): Promise<EbayOrdersReport> {
  const now = opts.now ?? new Date();
  const fetchFn = opts.fetchFn ?? fetch;
  const token = opts.token ?? (await getAccessToken(prisma, fetchFn, now));
  const orders = await holeEbayBestellungen(token, new Date(now.getTime() - EBAY_ORDERS_TAGE * 86_400_000), fetchFn);
  const { zeilen, meta, storniert } = ebayBestellungen(orders);

  // Stornierte, die nur aus eBay kamen (ohne Billbee-ID), wieder entfernen.
  let storniertEntfernt = 0;
  if (storniert.length > 0) {
    await prisma.sale.deleteMany({ where: { source: EBAY_ORDER_SOURCE, orderRef: { in: storniert } } });
    // Erstattet nach dem Versand: bleibt (zurückgeholt für die Rechnung, siehe orders/erstattungDb.ts).
    const erstattet = new Set((await prisma.erstattung.findMany({ where: { ref: { in: storniert }, versandt: true }, select: { ref: true } })).map((e) => e.ref));
    storniertEntfernt = (await prisma.shopOrder.deleteMany({ where: { ref: { in: storniert.filter((r) => !erstattet.has(r)) }, billbeeId: null } })).count;
  }

  const refs = [...new Set(zeilen.map((z) => z.orderRef!))];
  const vorhanden = new Set((await prisma.shopOrder.findMany({ where: { ref: { in: refs } }, select: { ref: true } })).map((o) => o.ref));
  // In Billbee zusammengefasste Bestellungen (aus LEC entfernt) nicht wieder anlegen.
  const zusammengefasst = await zusammengefuehrteRefs(prisma);
  const offen = zeilen.filter((z) => !vorhanden.has(z.orderRef!) && !zusammengefasst.has(z.orderRef!));

  // Artikel: zuerst über die eBay-Angebotsnummer, sonst wie bei Billbee über Name bzw. Set-Code.
  const ids = [...new Set(offen.map((z) => z.legacyItemId).filter((x): x is string => !!x))];
  const perAngebot = new Map(
    (ids.length ? await prisma.article.findMany({ where: { ebayItemId: { in: ids } }, select: { id: true, ebayItemId: true, active: true } }) : [])
      .sort((a, b) => Number(b.active) - Number(a.active))
      .map((a) => [a.ebayItemId!, a.id] as const)
      .reverse(),
  );
  const { rows: perName } = await resolveSalesToArticles(prisma, offen);
  const aufgeloest: ResolvedSale[] = offen.map((z, i) => ({ ...perName[i], articleId: (z.legacyItemId && perAngebot.get(z.legacyItemId)) || perName[i].articleId }));

  const verkaeufe = aufgeloest.flatMap((r) => (r.articleId && r.orderRef ? [{ articleId: r.articleId, soldAt: r.soldAt, qty: r.qty, unitPrice: r.unitPrice, orderRef: r.orderRef, source: EBAY_ORDER_SOURCE }] : []));
  if (verkaeufe.length > 0) {
    await prisma.sale.deleteMany({ where: { source: EBAY_ORDER_SOURCE, orderRef: { in: [...new Set(verkaeufe.map((v) => v.orderRef))] } } });
    await prisma.sale.createMany({ data: verkaeufe });
  }
  const persisted = await persistShopOrders(prisma, aufgeloest, { markNotified: false, now, meta });
  await holeEchteUhrzeiten(prisma, orders);
  await ziehBestandFuerNeueEbayBestellungen(prisma, aufgeloest.filter((r) => r.orderRef && persisted.newRefs.includes(r.orderRef)));
  await raeumeEbayVerkaeufeAuf(prisma);

  return { geholt: orders.length, neu: persisted.newRefs, schonDa: refs.length - new Set(offen.map((z) => z.orderRef)).size, storniertEntfernt, ohneArtikel: aufgeloest.filter((r) => !r.articleId).length };
}

/** Bestellungen, die Billbee nur mit Datum (Mitternacht) geliefert hat, bekommen die echte Uhrzeit von eBay, wenn der Berliner Tag gleich bleibt. */
export async function holeEchteUhrzeiten(prisma: PrismaClient, orders: EbayOrder[]): Promise<number> {
  const am = new Map<string, Date>();
  for (const o of orders) {
    const ref = o.orderId ?? o.legacyOrderId;
    const t = new Date(o.creationDate ?? "");
    if (ref && !Number.isNaN(t.getTime())) am.set(ref, t);
  }
  if (am.size === 0) return 0;
  const rows = await prisma.shopOrder.findMany({ where: { ref: { in: [...am.keys()] } }, select: { ref: true, placedAt: true } });
  let n = 0;
  for (const r of rows) {
    // Umgekehrte Richtung von bestellZeit: alt = Mitternacht, eBay = echte Zeit am selben Tag.
    if (istNurDatum(r.placedAt) && !istNurDatum(am.get(r.ref)!) && dayKey(r.placedAt.toISOString()) === dayKey(am.get(r.ref)!.toISOString())) {
      await prisma.shopOrder.update({ where: { ref: r.ref }, data: { placedAt: am.get(r.ref)! } });
      n++;
    }
  }
  return n;
}

/** Einzelverkäufe aus eBay, deren Bestellung Billbee inzwischen geliefert hat, entfernen (Billbee zählt sie selbst). */
export async function raeumeEbayVerkaeufeAuf(prisma: PrismaClient): Promise<number> {
  const ebay = await prisma.sale.findMany({ where: { source: EBAY_ORDER_SOURCE }, select: { orderRef: true } });
  const refs = [...new Set(ebay.map((s) => s.orderRef).filter((r): r is string => !!r))];
  if (refs.length === 0) return 0;
  const vonBillbee = await prisma.sale.findMany({ where: { source: "billbee-api", orderRef: { in: refs } }, select: { orderRef: true }, distinct: ["orderRef"] });
  const doppelt = vonBillbee.map((s) => s.orderRef).filter((r): r is string => !!r);
  if (doppelt.length === 0) return 0;
  return (await prisma.sale.deleteMany({ where: { source: EBAY_ORDER_SOURCE, orderRef: { in: doppelt } } })).count;
}
