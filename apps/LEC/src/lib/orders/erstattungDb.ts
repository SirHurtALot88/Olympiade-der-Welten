import type { PrismaClient } from "@prisma/client";
import { getAccessToken } from "../ebay/oauth";
import { holeTransaktionen, type EbayTransaktion } from "../ebay/finances";
import { ladeOderErzeugeSchluessel, type SignierVariante } from "../ebay/signatur";
import { EBAY_ORDERS_URL, istStorniert, type EbayOrder } from "../ebay/orders";
import { normalizeArticleName } from "../parsing/name";
import { resolveSalesToArticles } from "./persist";
import { grundVorschlag, type ErstattungGrund, type ErstattungPosition } from "./erstattung";

/**
 * Erstattungen aus eBay erkennen und speichern (siehe `erstattung.ts`). Nur lesend bei eBay. Nie gelöscht: eine Erstattung bleibt stehen,
 * auch wenn Billbee die Bestellung storniert. Ein von Chris gewählter Grund wird nie überschrieben.
 */

type FetchFn = typeof fetch;
/** So weit zurück sucht jeder Lauf nach Erstattungen (Fälle „nicht erhalten“ ziehen sich über Wochen). */
export const ERSTATTUNG_TAGE = 120;

const r2 = (n: number) => Math.round(n * 100) / 100;
const zahl = (b: { value?: string } | undefined): number | null => {
  const v = b?.value != null ? Number(b.value) : NaN;
  return Number.isFinite(v) ? v : null;
};

/**
 * REFUND-Buchungen je Bestellung: abgezogener Betrag (positiv), späteste Buchung und, falls im Zeitraum, die Gutschrift des Verkaufs (SALE,
 * nach Gebühr). Live-Befund 29.12.2026: eine volle Erstattung zieht mindestens die Verkaufsgutschrift ab (die einbehaltene Festgebühr kommt dazu),
 * eine Teilerstattung deutlich weniger.
 */
export function refundsJeBestellung(liste: EbayTransaktion[]): Map<string, { netto: number; datum: string | null; verkaufNetto: number | null }> {
  const out = new Map<string, { netto: number; datum: string | null; verkaufNetto: number | null }>();
  const verkauf = new Map<string, number>();
  for (const t of liste) {
    if (!t.orderId) continue;
    if (t.typ === "SALE") verkauf.set(t.orderId, (verkauf.get(t.orderId) ?? 0) + t.betrag);
    if (t.typ !== "REFUND") continue;
    const alt = out.get(t.orderId) ?? { netto: 0, datum: null, verkaufNetto: null };
    alt.netto += -t.betrag;
    if (t.datum && (!alt.datum || t.datum > alt.datum)) alt.datum = t.datum;
    out.set(t.orderId, alt);
  }
  for (const [ref, v] of out) {
    v.netto = r2(v.netto);
    const s = verkauf.get(ref);
    v.verkaufNetto = s != null ? r2(s) : null;
  }
  return out;
}

/** Angaben aus der eBay-Bestellung: an den Käufer erstattet, Bestellsumme, erstattete Positionen, Storno und Versand. */
export function ausEbayBestellung(o: EbayOrder | null, netto: number, verkaufNetto: number | null = null): { brutto: number; gesamt: number | null; positionen: ErstattungPosition[]; storniert: boolean; versandt: boolean } {
  if (!o) return { brutto: netto, gesamt: null, positionen: [], storniert: false, versandt: true };
  const gesamt = zahl(o.pricingSummary?.total);
  // Voll erstattet: storniert, oder es wurde mindestens die Verkaufsgutschrift abgezogen. Dann bekam der Käufer die ganze Bestellsumme zurück.
  const voll = istStorniert(o) || (verkaufNetto != null && verkaufNetto > 0 && netto >= verkaufNetto - 0.05);
  const zahlungen = (o.paymentSummary?.refunds ?? []).filter((r) => r.refundStatus !== "FAILED").map((r) => zahl(r.amount) ?? 0);
  const positionen: ErstattungPosition[] = (o.lineItems ?? []).flatMap((li) => {
    const betrag = r2((li.refunds ?? []).reduce((s, r) => s + (zahl(r.amount) ?? 0), 0));
    if (!(betrag > 0)) return [];
    const kosten = zahl(li.lineItemCost) ?? 0;
    return [{ titel: (li.title ?? "").trim(), betrag, voll: voll || (kosten > 0 && betrag >= kosten - 0.02) }];
  });
  // Bei voller Erstattung zählen alle Positionen als voll erstattet, auch wenn eBay sie nicht einzeln ausweist.
  if (voll && positionen.length === 0) for (const li of o.lineItems ?? []) positionen.push({ titel: (li.title ?? "").trim(), betrag: zahl(li.lineItemCost) ?? 0, voll: true });
  const ausZahlungen = r2(zahlungen.reduce((s, v) => s + v, 0));
  const ausPositionen = r2(positionen.reduce((s, p) => s + p.betrag, 0));
  // eBays eigene Erstattungsbeträge gelten nur, wenn sie über dem abgezogenen Betrag liegen (sonst sind es schon Nettobeträge).
  const ebayBrutto = Math.max(ausZahlungen, ausPositionen);
  const brutto = voll && gesamt != null ? Math.max(gesamt, ebayBrutto) : Math.max(netto, ebayBrutto);
  const status = o.orderFulfillmentStatus ?? null;
  return { brutto: r2(brutto), gesamt, positionen, storniert: istStorniert(o), versandt: status !== "NOT_STARTED" };
}

export async function holeEbayBestellung(token: string, ref: string, fetchFn: FetchFn): Promise<EbayOrder | null> {
  const res = await fetchFn(`${EBAY_ORDERS_URL}/${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`eBay-Bestellung ${res.status}`);
  return (await res.json()) as EbayOrder;
}

export interface BestellSchnappschuss {
  ref: string;
  billbeeId: string | null;
  placedAt: string;
  shippedAt: string | null;
  state: number | null;
  country: string | null;
  shippingPaid: number | null;
  items: { articleId: string | null; title: string; qty: number; unitPrice: number; ekAtSale: number | null }[];
}

/** Bestellungen vor dem Entfernen festhalten (in Billbee storniert): nichts geht verloren. */
export async function archiviereBestellungen(prisma: PrismaClient, refs: string[], grund: string): Promise<void> {
  if (refs.length === 0) return;
  const rows = await prisma.shopOrder.findMany({ where: { ref: { in: refs } }, include: { items: true } });
  for (const o of rows) {
    const daten: BestellSchnappschuss = {
      ref: o.ref,
      billbeeId: o.billbeeId,
      placedAt: o.placedAt.toISOString(),
      shippedAt: o.shippedAt ? o.shippedAt.toISOString() : null,
      state: o.state,
      country: o.country,
      shippingPaid: o.shippingPaid,
      items: o.items.map((i) => ({ articleId: i.articleId, title: i.title, qty: i.qty, unitPrice: i.unitPrice, ekAtSale: i.ekAtSale })),
    };
    const value = JSON.stringify(daten);
    await prisma.bestellArchiv.upsert({ where: { ref: o.ref }, create: { ref: o.ref, grund, daten: value }, update: { grund, daten: value, at: new Date() } });
  }
}

/**
 * Holt eine erstattete, schon entfernte Bestellung zurück (für die Rechnung: Einkauf und Porto der verlorenen Karte bleiben sichtbar).
 * Zuerst aus dem Archiv, sonst aus der eBay-Bestellung (Positionen nach Titel den Artikeln zugeordnet, EK wie beim Verkauf aus dem Artikel).
 */
async function holeZurueck(prisma: PrismaClient, ref: string, ebay: EbayOrder | null, now: Date): Promise<boolean> {
  const archiv = await prisma.bestellArchiv.findUnique({ where: { ref } });
  if (archiv) {
    const d = JSON.parse(archiv.daten) as BestellSchnappschuss;
    await prisma.shopOrder.create({
      data: {
        ref,
        billbeeId: d.billbeeId,
        placedAt: new Date(d.placedAt),
        shippedAt: d.shippedAt ? new Date(d.shippedAt) : null,
        state: d.state,
        country: d.country,
        shippingPaid: d.shippingPaid,
        notifiedAt: now,
        items: { create: d.items.map((i) => ({ articleId: i.articleId, title: i.title, qty: i.qty, unitPrice: i.unitPrice, ekAtSale: i.ekAtSale })) },
      },
    });
    return true;
  }
  if (!ebay?.creationDate) return false;
  const soldAt = new Date(ebay.creationDate);
  const zeilen = (ebay.lineItems ?? []).flatMap((li) => {
    const title = (li.title ?? "").trim();
    const qty = li.quantity ?? 0;
    const summe = zahl(li.lineItemCost);
    if (!title || !(qty > 0) || summe == null) return [];
    return [{ nameRaw: title, nameNormalized: normalizeArticleName(title).normalized, soldAt, qty, unitPrice: r2(summe / qty), orderRef: ref }];
  });
  if (zeilen.length === 0) return false;
  const { rows } = await resolveSalesToArticles(prisma, zeilen);
  const ids = rows.map((r) => r.articleId).filter((a): a is string => !!a);
  const ek = new Map((await prisma.article.findMany({ where: { id: { in: ids } }, select: { id: true, currentEk: true } })).map((a) => [a.id, a.currentEk != null && a.currentEk > 0 ? a.currentEk : null]));
  const land = ebay.fulfillmentStartInstructions?.[0]?.shippingStep?.shipTo?.contactAddress?.countryCode;
  await prisma.shopOrder.create({
    data: {
      ref,
      placedAt: soldAt,
      country: land ? land.toUpperCase() : null,
      shippingPaid: zahl(ebay.pricingSummary?.deliveryCost),
      notifiedAt: now,
      items: { create: rows.map((r) => ({ articleId: r.articleId, title: r.nameRaw, qty: r.qty, unitPrice: r.unitPrice, ekAtSale: r.articleId ? ek.get(r.articleId) ?? null : null })) },
    },
  });
  return true;
}

export interface ErstattungLauf {
  gefunden: number;
  neu: number;
  geaendert: number;
  zurueckgeholt: number;
  offen: number;
}

/**
 * Ein Lauf: REFUND-Buchungen der letzten `ERSTATTUNG_TAGE` Tage holen, neue oder geänderte mit der eBay-Bestellung ergänzen, speichern und
 * entfernte, versandte Bestellungen zurückholen. Der Grund wird nur gesetzt, wenn er sicher ist, und nie über eine Wahl von Chris.
 */
export async function erkenneErstattungen(prisma: PrismaClient, opts: { fetchFn?: FetchFn; now?: Date; token?: string; neuBewerten?: boolean } = {}): Promise<ErstattungLauf> {
  const now = opts.now ?? new Date();
  const fetchFn = opts.fetchFn ?? fetch;
  const token = opts.token ?? (await getAccessToken(prisma, fetchFn, now));
  const signer = opts.token ? undefined : await ladeOderErzeugeSchluessel(prisma, undefined, fetchFn);
  const von = new Date(now.getTime() - ERSTATTUNG_TAGE * 86_400_000).toISOString().slice(0, 10);
  const bis = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);
  let liste: EbayTransaktion[] | null = null;
  let letzterFehler: unknown = null;
  // Dieselben Signatur-Varianten wie die Lese-Route /api/ebay/transaktionen: die erste, die antwortet, gilt.
  for (const v of ["pfadUndQuery", "pfadMitQuery", "ohneQuery"] as SignierVariante[]) {
    try {
      liste = await holeTransaktionen(token, von, bis, fetchFn, signer, v);
      break;
    } catch (e) {
      letzterFehler = e;
    }
  }
  if (!liste) throw letzterFehler instanceof Error ? letzterFehler : new Error("eBay-Transaktionen nicht lesbar");
  const je = refundsJeBestellung(liste);
  const bericht: ErstattungLauf = { gefunden: je.size, neu: 0, geaendert: 0, zurueckgeholt: 0, offen: 0 };
  const alt = new Map((await prisma.erstattung.findMany({ where: { ref: { in: [...je.keys()] } } })).map((e) => [e.ref, e]));
  for (const [ref, r] of je) {
    const vorher = alt.get(ref);
    const fehltBestellung = (await prisma.shopOrder.count({ where: { ref } })) === 0;
    const unveraendert = vorher && Math.abs(vorher.netto - r.netto) < 0.005 && !(opts.neuBewerten ?? false);
    if (unveraendert && !(fehltBestellung && vorher.versandt && !vorher.zurueckgeholt)) continue;
    let ebay: EbayOrder | null = null;
    try {
      ebay = await holeEbayBestellung(token, ref, fetchFn);
    } catch {
      ebay = null;
    }
    const a = ausEbayBestellung(ebay, r.netto, r.verkaufNetto);
    const v = grundVorschlag(a);
    const vonChris = vorher?.quelle === "chris";
    const grund: ErstattungGrund | null = vonChris ? (vorher!.grund as ErstattungGrund) : v.sicher ? v.grund : null;
    const daten = {
      netto: r.netto,
      brutto: a.brutto,
      gesamt: a.gesamt,
      erstattetAm: r.datum ? new Date(r.datum) : now,
      versandt: a.versandt,
      storniert: a.storniert,
      positionen: JSON.stringify(a.positionen),
      vorschlag: v.grund,
      grund,
      quelle: vonChris ? "chris" : grund ? "auto" : null,
      entschiedenAm: vonChris ? vorher!.entschiedenAm : grund ? now : null,
    };
    await prisma.erstattung.upsert({ where: { ref }, create: { ref, ...daten }, update: daten });
    if (vorher) bericht.geaendert++;
    else bericht.neu++;
    // Versandt und schon aus LEC verschwunden (in Billbee storniert): zurückholen, damit Einkauf und Porto als Verlust sichtbar bleiben.
    if (fehltBestellung && a.versandt) {
      try {
        if (await holeZurueck(prisma, ref, ebay, now)) {
          await prisma.erstattung.update({ where: { ref }, data: { zurueckgeholt: true } });
          bericht.zurueckgeholt++;
        }
      } catch {
        // Zurückholen ist eine Zugabe: der nächste Lauf versucht es erneut.
      }
    }
  }
  bericht.offen = await prisma.erstattung.count({ where: { grund: null } });
  return bericht;
}

/** Grund von Hand wählen (Chris). */
export async function setzeErstattungGrund(prisma: PrismaClient, ref: string, grund: ErstattungGrund, now: Date = new Date()): Promise<boolean> {
  const res = await prisma.erstattung.updateMany({ where: { ref }, data: { grund, quelle: "chris", entschiedenAm: now } });
  return res.count > 0;
}
