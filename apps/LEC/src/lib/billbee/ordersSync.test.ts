import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { syncBillbeeOrdersCompact } from "./ordersSync";

const CONFIG = { apiKey: "K", user: "u", password: "p", baseUrl: "https://example.test/api/v1" };
const NOW = new Date("2026-11-28T20:00:00Z");
const A = "Yu-Gi-Oh! ALIN-DE035 Azamina Super Rare NM 1st";
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

function fake(orders: unknown[], stock: number, calls: string[]): typeof fetch {
  return (async (url: URL) => {
    const p = new URL(String(url)).pathname;
    calls.push(p);
    if (p.endsWith("/orders")) return json({ Paging: { TotalPages: 1 }, Data: orders });
    if (p.includes("/products/")) return json({ Data: { Id: 7, StockCurrent: stock } });
    return new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
}

const order = (nr: string, state = 4, extra: Record<string, unknown> = {}) => ({
  ...extra,
  OrderNumber: nr,
  CreatedAt: "2026-11-28T19:30:00Z",
  State: state,
  OrderItems: [{ Quantity: 1, TotalPrice: 3.82, Product: { Title: A, SKU: "AZ" } }],
});

describe("syncBillbeeOrdersCompact", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
    await db.prisma.article.create({ data: { nameNormalized: "alin-de035 azamina super rare", nameRaw: A, setCode: "ALIN-DE035", packQty: 1, isCard: true, active: true, stock: 1, billbeeId: "7" } });
  });
  afterEach(async () => {
    await db.cleanup();
  });

  it("legt die Bestellung an, ersetzt den Einzelverkauf und liest den Bestand nach, ohne den Artikelstamm zu laden", async () => {
    const calls: string[] = [];
    const report = await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn: fake([order("1001")], 0, calls) });

    expect(report.newRefs).toEqual(["1001"]);
    expect(report.stockChanged).toBe(1);
    expect(calls.some((c) => c.endsWith("/products"))).toBe(false);
    const o = await db.prisma.shopOrder.findUnique({ where: { ref: "1001" }, include: { items: true } });
    expect(o?.notifiedAt).toBeNull();
    expect(o?.items).toHaveLength(1);
    expect(o?.items[0].unitPrice).toBeCloseTo(3.82, 2);
    expect(await db.prisma.sale.count({ where: { orderRef: "1001" } })).toBe(1);
    expect((await db.prisma.article.findFirst({ where: { nameRaw: A } }))!.stock).toBe(0);

    // zweiter Lauf: nichts Neues, kein Doppelverkauf
    const again = await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn: fake([order("1001")], 0, []) });
    expect(again.newRefs).toEqual([]);
    expect(again.updated).toBe(1);
    expect(await db.prisma.sale.count({ where: { orderRef: "1001" } })).toBe(1);
  });

  it("entfernt eine nachtraeglich stornierte Bestellung", async () => {
    await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn: fake([order("1002")], 0, []) });
    expect(await db.prisma.shopOrder.count({ where: { ref: "1002" } })).toBe(1);
    const r = await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn: fake([order("1002", 8)], 0, []) });
    expect(r.removed).toBe(1);
    expect(await db.prisma.shopOrder.count({ where: { ref: "1002" } })).toBe(0);
    expect(await db.prisma.sale.count({ where: { orderRef: "1002" } })).toBe(0);
  });

  it("setzt 'gerade nachbestellt' zurueck, wenn der Bestand steigt", async () => {
    await db.prisma.article.updateMany({ where: { nameRaw: A }, data: { stock: 0, reorderedAt: new Date(), reorderedQty: 3 } });
    await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn: fake([order("1003")], 3, []) });
    const a = await db.prisma.article.findFirst({ where: { nameRaw: A } });
    expect(a).toMatchObject({ stock: 3, reorderedAt: null, reorderedQty: null });
  });

  it("speichert Lieferland und den Versand, den der Kaeufer zahlt", async () => {
    await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn: fake([order("2001", 4, { ShippedAt: "2026-11-29T08:00:00Z", ShippingCost: 6.99, ShippingAddress: { CountryISO2: "ch", Country: "Switzerland" } }), order("2002", 4, { ShippingCost: 0, ShippingAddress: { Country: "Deutschland" } })], 0, []) });
    expect(await db.prisma.shopOrder.findUnique({ where: { ref: "2001" } })).toMatchObject({ country: "CH", shippingPaid: 6.99, shippedAt: new Date("2026-11-29T08:00:00Z") });
    expect(await db.prisma.shopOrder.findUnique({ where: { ref: "2002" } })).toMatchObject({ country: "DE", shippingPaid: 0 });
  });

  it("ordnet Verkaeufe ohne Bestellnummer nicht bei jedem Lauf neu an (keine Dubletten)", async () => {
    const ohneNr = { CreatedAt: "2026-11-28T19:30:00Z", State: 4, OrderItems: [{ Quantity: 1, TotalPrice: 3.82, Product: { Title: A, SKU: "AZ" } }] };
    await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn: fake([ohneNr], 1, []) });
    await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn: fake([ohneNr], 1, []) });
    expect(await db.prisma.sale.count()).toBe(0);
  });

  it("bucht einen Bestandszuwachs als Einkauf (R4): kuerzlich verkaufter Artikel, Bestand schon angehoben, der volle Abruf sieht ihn nicht mehr", async () => {
    // letzter voller Abruf vor der Bestellung; Bestand 1, die Bestellung (1 Stueck) kam danach, Nachkauf von 10 Stueck zu 3 € ist eingetroffen
    await db.prisma.importBatch.create({ data: { kind: "billbee_artikel", fileName: "Billbee-API", rowCount: 1, matchedCount: 1, unmatchedCount: 0, createdAt: new Date("2026-11-28T18:00:00Z") } });
    const fetchFn = (async (url: URL) => {
      const p = new URL(String(url)).pathname;
      if (p.endsWith("/orders")) return json({ Paging: { TotalPages: 1 }, Data: [order("3001")] });
      if (p.includes("/products/")) return json({ Data: { Id: 7, StockCurrent: 10, CostPrice: 3 } });
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;
    await syncBillbeeOrdersCompact(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn });
    const p = await db.prisma.purchase.findFirstOrThrow();
    // 9 Stueck mehr im Bestand + 1 verkauftes Stueck seit dem letzten Abgleich = 10 gekauft; Einkaufsversand 10 x 0,575 € (1,15 € x 50 %)
    expect(p).toMatchObject({ qty: 10, unitEk: 3 });
    expect(p.buyShipping).toBeCloseTo(5.75, 2);
  });
});
