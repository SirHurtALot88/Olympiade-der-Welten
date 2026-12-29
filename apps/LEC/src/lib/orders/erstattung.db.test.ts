import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { persistShopOrders } from "./persist";
import { erkenneErstattungen, setzeErstattungGrund } from "./erstattungDb";
import { loadOrderList } from "./view";
import { normalizeArticleName } from "../parsing/name";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const NOW = new Date("2026-12-29T12:00:00Z");
const TITEL = "Yu-Gi-Oh! RA04-DE192 Das Auge von Timaeus Platinum Secret Rare NM 1st";

/** Falsche eBay-Antworten: Finances mit einer vollen Erstattung, Fulfillment mit der Bestellung. */
function fakeEbay(opts: { refund?: number; storniert?: boolean } = {}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/sell/finances/v1/transaction")) {
      return new Response(JSON.stringify({ transactions: [
        { orderId: "T-1", transactionType: "SALE", transactionDate: "2026-12-17T10:00:00Z", amount: { value: "7.40" }, totalFeeAmount: { value: "1.59" }, bookingEntry: "CREDIT" },
        { orderId: "T-1", transactionType: "REFUND", transactionDate: "2026-12-29T09:00:00Z", amount: { value: String(opts.refund ?? 7.6) }, bookingEntry: "DEBIT" },
      ] }), { status: 200 });
    }
    if (url.includes("/sell/fulfillment/v1/order/T-1")) {
      return new Response(JSON.stringify({
        orderId: "T-1", creationDate: "2026-12-17T10:00:00Z", orderFulfillmentStatus: "FULFILLED",
        cancelStatus: { cancelState: opts.storniert ? "CANCELED" : "NONE_REQUESTED" },
        pricingSummary: { total: { value: "8.99" }, deliveryCost: { value: "0" } },
        paymentSummary: { refunds: [{ amount: { value: "8.99" }, refundStatus: "REFUNDED" }] },
        lineItems: [{ title: TITEL, quantity: 1, lineItemCost: { value: "8.99" }, refunds: [{ amount: { value: "8.99" } }] }],
      }), { status: 200 });
    }
    return new Response("nicht gefunden", { status: 404 });
  }) as typeof fetch;
}

async function bestellung(ref: string) {
  const a = await db.prisma.article.create({ data: { nameRaw: TITEL, nameNormalized: normalizeArticleName(TITEL).normalized, currentEk: 2, stock: 0 } });
  await db.prisma.shopOrder.create({ data: { ref, placedAt: new Date("2026-12-17T10:00:00Z"), shippedAt: new Date("2026-12-18T10:00:00Z"), billbeeId: "b1", items: { create: [{ title: TITEL, qty: 1, unitPrice: 8.99, ekAtSale: 2, articleId: a.id }] } } });
}

describe("eBay-Erstattungen", () => {
  it("erkennt eine volle Erstattung, rechnet Karte weg als Verlust und lässt Chris den Grund wählen", async () => {
    await bestellung("T-1");
    const lauf = await erkenneErstattungen(db.prisma, { fetchFn: fakeEbay(), now: NOW, token: "x" });
    expect(lauf).toMatchObject({ gefunden: 1, neu: 1, offen: 1 });
    let list = await loadOrderList(db.prisma, 31, NOW);
    let o = list.orders.find((x) => x.ref === "T-1")!;
    expect(o.erstattung).toMatchObject({ grund: "weg", offen: true, brutto: 8.99, netto: 7.6 });
    expect(o.rating.revenue).toBe(0);
    expect(o.rating.ek).toBe(2);
    expect(o.rating.loss).toBe(true);

    expect(await setzeErstattungGrund(db.prisma, "T-1", "zurueck", NOW)).toBe(true);
    // Ein neuer Lauf überschreibt die Wahl von Chris nicht.
    await erkenneErstattungen(db.prisma, { fetchFn: fakeEbay({ refund: 7.7 }), now: NOW, token: "x" });
    list = await loadOrderList(db.prisma, 31, NOW);
    o = list.orders.find((x) => x.ref === "T-1")!;
    expect(o.erstattung).toMatchObject({ grund: "zurueck", offen: false, quelle: "chris", netto: 7.7 });
    expect(o.rating.ek).toBe(0);
  });

  it("Billbee-Storno entfernt eine erstattete versandte Bestellung nicht, andere landen im Archiv", async () => {
    await bestellung("T-1");
    await db.prisma.shopOrder.create({ data: { ref: "S-2", placedAt: new Date("2026-12-20T10:00:00Z"), items: { create: [{ title: "x", qty: 1, unitPrice: 1 }] } } });
    await erkenneErstattungen(db.prisma, { fetchFn: fakeEbay({ storniert: true }), now: NOW, token: "x" });
    const r = await persistShopOrders(db.prisma, [], { markNotified: false, cancelledRefs: ["T-1", "S-2"], now: NOW });
    expect(r.removed).toBe(1);
    expect(await db.prisma.shopOrder.count({ where: { ref: "T-1" } })).toBe(1);
    expect(await db.prisma.shopOrder.count({ where: { ref: "S-2" } })).toBe(0);
    const archiv = await db.prisma.bestellArchiv.findUnique({ where: { ref: "S-2" } });
    expect(JSON.parse(archiv!.daten).items[0].unitPrice).toBe(1);
  });

  it("holt eine schon entfernte, erstattete Bestellung zurück (aus dem Archiv, sonst aus eBay)", async () => {
    await bestellung("T-1");
    // Billbee war schneller: storniert und entfernt, bevor die Erstattung erkannt wurde.
    await persistShopOrders(db.prisma, [], { markNotified: false, cancelledRefs: ["T-1"], now: NOW });
    expect(await db.prisma.shopOrder.count({ where: { ref: "T-1" } })).toBe(0);
    const lauf = await erkenneErstattungen(db.prisma, { fetchFn: fakeEbay(), now: NOW, token: "x" });
    expect(lauf.zurueckgeholt).toBe(1);
    const o = await db.prisma.shopOrder.findUnique({ where: { ref: "T-1" }, include: { items: true } });
    expect(o?.billbeeId).toBe("b1");
    expect(o?.items[0].ekAtSale).toBe(2);

    // Ohne Archiv: aus der eBay-Bestellung, Artikel nach Titel.
    await db.prisma.erstattung.deleteMany();
    await db.prisma.bestellArchiv.deleteMany();
    await db.prisma.shopOrder.deleteMany({ where: { ref: "T-1" } });
    await erkenneErstattungen(db.prisma, { fetchFn: fakeEbay(), now: NOW, token: "x" });
    const o2 = await db.prisma.shopOrder.findUnique({ where: { ref: "T-1" }, include: { items: true } });
    expect(o2?.items[0].unitPrice).toBe(8.99);
    expect(o2?.items[0].ekAtSale).toBe(2);
  });
});
