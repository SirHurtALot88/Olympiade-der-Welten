import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { ebayBestellungen, holeEbayBestellungen, raeumeEbayVerkaeufeAuf, syncEbayOrders, type EbayOrder } from "./orders";

const bestellung = (o: Partial<EbayOrder> = {}): EbayOrder => ({
  orderId: "16-15356-57206",
  creationDate: "2026-12-09T08:15:00.000Z",
  cancelStatus: { cancelState: "NONE_REQUESTED" },
  pricingSummary: { deliveryCost: { value: "1.95", currency: "EUR" } },
  fulfillmentStartInstructions: [{ shippingStep: { shipTo: { contactAddress: { countryCode: "de" } } } }],
  lineItems: [
    { legacyItemId: "111", title: "RA03-DE137 Der geflügelte Drache von Ra Platinum Secret Rare NM", quantity: 2, lineItemCost: { value: "99.98", currency: "EUR" } },
    { legacyItemId: "222", title: "Unbekannte Karte", quantity: 1, lineItemCost: { value: "4.99", currency: "EUR" } },
  ],
  ...o,
});

describe("eBay-Bestellungen umrechnen (rein)", () => {
  it("Positionen mit Stückpreis, Lieferland und Versand; keine Käuferdaten", () => {
    const { zeilen, meta, storniert } = ebayBestellungen([bestellung()]);
    expect(storniert).toEqual([]);
    expect(zeilen).toHaveLength(2);
    expect(zeilen[0]).toMatchObject({ orderRef: "16-15356-57206", qty: 2, unitPrice: 49.99, legacyItemId: "111" });
    expect(meta.get("16-15356-57206")).toEqual({ country: "DE", shippingPaid: 1.95, state: null, shippedAt: null, buyer: null });
  });
  it("stornierte Bestellungen getrennt, ohne Positionen", () => {
    const r = ebayBestellungen([bestellung({ cancelStatus: { cancelState: "CANCELED" } })]);
    expect(r.zeilen).toEqual([]);
    expect(r.storniert).toEqual(["16-15356-57206"]);
  });
});

describe("eBay-Bestellungen abrufen", () => {
  it("folgt der nächsten Seite und meldet fehlende Rechte verständlich", async () => {
    const urls: string[] = [];
    const fetchFn = (async (url: string) => {
      urls.push(url);
      if (urls.length === 1) return new Response(JSON.stringify({ orders: [bestellung()], next: "https://api.ebay.com/next" }));
      return new Response(JSON.stringify({ orders: [bestellung({ orderId: "17-1-2" })] }));
    }) as unknown as typeof fetch;
    const r = await holeEbayBestellungen("t", new Date("2026-12-07T00:00:00Z"), fetchFn);
    expect(r.map((o) => o.orderId)).toEqual(["16-15356-57206", "17-1-2"]);
    expect(decodeURIComponent(urls[0])).toContain("creationdate:[2026-12-07T00:00:00.000Z..]");
    const verboten = (async () => new Response("{}", { status: 403 })) as unknown as typeof fetch;
    await expect(holeEbayBestellungen("t", new Date(), verboten)).rejects.toThrow(/Bestellungen lesen/);
  });
});

describe("eBay-Bestellungen speichern (mit Datenbank)", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  const holen = (orders: EbayOrder[]) => (async () => new Response(JSON.stringify({ orders }))) as unknown as typeof fetch;
  const now = new Date("2026-12-09T10:00:00Z");

  it("legt neue Bestellungen an (Artikel über die Angebotsnummer), fasst Billbee-Bestellungen nicht an, Billbee ersetzt die eBay-Verkäufe", async () => {
    const p = db.prisma;
    const art = await p.article.create({ data: { nameRaw: "Ra", nameNormalized: "ra", ebayItemId: "111", currentEk: 19.95, stock: 3 } });
    await p.shopOrder.create({ data: { ref: "billbee-schon-da", placedAt: now, billbeeId: "B1" } });

    const r = await syncEbayOrders(p, { token: "t", now, fetchFn: holen([bestellung(), bestellung({ orderId: "billbee-schon-da" })]) });
    expect(r.neu).toEqual(["16-15356-57206"]);
    expect(r.schonDa).toBe(1);
    expect(r.ohneArtikel).toBe(1);
    const o = await p.shopOrder.findUnique({ where: { ref: "16-15356-57206" }, include: { items: true } });
    expect(o).toMatchObject({ country: "DE", shippingPaid: 1.95, billbeeId: null, notifiedAt: null });
    expect(o!.items.find((i) => i.articleId === art.id)).toMatchObject({ qty: 2, unitPrice: 49.99, ekAtSale: 19.95 });
    // Bestand sofort abgezogen (3 - 2), beim zweiten Lauf nicht noch einmal.
    expect((await p.article.findUnique({ where: { id: art.id } }))!.stock).toBe(1);
    expect(await p.sale.findMany({ where: { source: "ebay-api" } })).toHaveLength(1);
    expect(await p.shopOrderItem.count({ where: { order: { ref: "billbee-schon-da" } } })).toBe(0);

    // Zweiter Lauf: nichts doppelt.
    await syncEbayOrders(p, { token: "t", now, fetchFn: holen([bestellung()]) });
    expect((await p.article.findUnique({ where: { id: art.id } }))!.stock).toBe(1);
    expect(await p.sale.count({ where: { source: "ebay-api" } })).toBe(1);
    expect(await p.shopOrder.count({ where: { ref: "16-15356-57206" } })).toBe(1);

    // Billbee liefert dieselbe Bestellung: die eBay-Verkäufe fallen weg.
    await p.sale.create({ data: { articleId: art.id, soldAt: now, qty: 2, unitPrice: 49.99, orderRef: "16-15356-57206", source: "billbee-api" } });
    expect(await raeumeEbayVerkaeufeAuf(p)).toBe(1);
    expect(await p.sale.count({ where: { orderRef: "16-15356-57206" } })).toBe(1);
  });

  it("storniert: nur-eBay-Bestellung samt Verkäufen weg, Billbee-Bestellung bleibt", async () => {
    const p = db.prisma;
    await p.article.create({ data: { nameRaw: "Ra", nameNormalized: "ra", ebayItemId: "111" } });
    await syncEbayOrders(p, { token: "t", now, fetchFn: holen([bestellung()]) });
    await p.shopOrder.create({ data: { ref: "17-9-9", placedAt: now, billbeeId: "B2" } });
    const r = await syncEbayOrders(p, { token: "t", now, fetchFn: holen([bestellung({ cancelStatus: { cancelState: "CANCELED" } }), bestellung({ orderId: "17-9-9", cancelStatus: { cancelState: "CANCELED" } })]) });
    expect(r.storniertEntfernt).toBe(1);
    expect(await p.shopOrder.count({ where: { ref: "16-15356-57206" } })).toBe(0);
    expect(await p.sale.count({ where: { source: "ebay-api" } })).toBe(0);
    expect(await p.shopOrder.count({ where: { ref: "17-9-9" } })).toBe(1);
  });
});
