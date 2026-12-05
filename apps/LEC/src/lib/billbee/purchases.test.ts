import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { purchasedQty, PURCHASE_SOURCE, recordPurchases } from "./purchases";
import { syncBillbee } from "./sync";

const CONFIG = { apiKey: "K", user: "u", password: "p", baseUrl: "https://example.test/api/v1" };
const NOW = new Date("2026-10-13T12:00:00Z");
const A = "Yu-Gi-Oh! ABCD-DE001 Alpha Rare NM";
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

function fake(product: Record<string, unknown>, orderAt: string): typeof fetch {
  return (async (url: URL) => {
    const p = new URL(String(url)).pathname;
    if (p.endsWith("/products")) return json({ Paging: { TotalPages: 1 }, Data: [product] });
    if (p.endsWith("/orders"))
      return json({ Paging: { TotalPages: 1 }, Data: [{ CreatedAt: orderAt, State: 4, OrderNumber: "N1", OrderItems: [{ Quantity: 2, TotalPrice: 11, Product: { Title: A, SKU: "A" } }] }] });
    return new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
}
const prod = (stock: number, cost: number) => ({ Id: 1, SKU: "A", Title: A, Price: 6.99, CostPrice: cost, StockCurrent: stock });
const run = (db: TestDb, fetchFn: typeof fetch) => syncBillbee(db.prisma, { config: CONFIG, now: NOW, minGapMs: 0, sleep: async () => {}, fetchFn });

describe("purchasedQty", () => {
  it("Zuwachs ist der Einkauf", () => expect(purchasedQty(4, 10, 0)).toBe(6));
  it("zwischenzeitlich Verkauftes zaehlt mit", () => expect(purchasedQty(4, 8, 2)).toBe(6));
  it("kein Zuwachs: kein Einkauf", () => {
    expect(purchasedQty(4, 4, 0)).toBeNull();
    expect(purchasedQty(4, 3, 0)).toBeNull();
  });
});

describe("Einkaeufe aus dem Billbee-Abgleich", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  it("erster Abgleich ist nur Ausgangsbestand, ein Zuwachs danach ist ein Einkauf zum neuen EK", async () => {
    const first = await run(db, fake(prod(4, 2.5), "2026-10-05T10:00:00Z"));
    expect(first.purchasesDetected).toBe(0);
    expect(await db.prisma.purchase.count()).toBe(0);

    const second = await run(db, fake(prod(10, 3), "2026-10-05T10:00:00Z"));
    expect(second.purchasesDetected).toBe(1);
    const p = await db.prisma.purchase.findFirstOrThrow();
    expect(p).toMatchObject({ qty: 6, unitEk: 3, source: PURCHASE_SOURCE });
  });

  it("gleicher EK bei mehr Bestand: Einkauf zum selben Preis", async () => {
    await run(db, fake(prod(4, 2.5), "2026-10-05T10:00:00Z"));
    await run(db, fake(prod(7, 2.5), "2026-10-05T10:00:00Z"));
    expect(await db.prisma.purchase.findFirstOrThrow()).toMatchObject({ qty: 3, unitEk: 2.5 });
  });

  it("weniger Bestand oder fehlender EK: kein Einkauf", async () => {
    await run(db, fake(prod(4, 2.5), "2026-10-05T10:00:00Z"));
    await run(db, fake(prod(2, 2.5), "2026-10-05T10:00:00Z"));
    await run(db, fake(prod(9, 0), "2026-10-05T10:00:00Z"));
    expect(await db.prisma.purchase.count()).toBe(0);
  });

  it("Verkaeufe zwischen den Abgleichen werden zum Zuwachs addiert", async () => {
    await run(db, fake(prod(4, 2.5), "2026-10-05T10:00:00Z"));
    // Bestellung (2 Stueck) liegt nach dem ersten Abgleich: Bestand 4 -> 8 heisst 6 gekauft, nicht 4
    await run(db, fake(prod(8, 2.5), "2099-01-01T10:00:00Z"));
    expect(await db.prisma.purchase.findFirstOrThrow()).toMatchObject({ qty: 6 });
  });

  it("Einkaufsversand: je erkanntem Stueck wie im Kostenkern (R5), mit Chris' Jahresvolumen", async () => {
    const a = await db.prisma.article.create({ data: { nameRaw: A, nameNormalized: "abcd-de001 alpha rare", stock: 10 } });
    // 2.850 Stueck im Jahr (BETRIEBSZAHLEN): 904 Einkaufsbestellungen x 1,15 € / 2.850 = 0,3648 € je Stueck
    await db.prisma.saleWindow.create({ data: { articleId: a.id, window: "365", windowFrom: new Date("2025-12-01"), windowTo: new Date("2026-12-01"), qty: 2850, revenue: 14250, ek: 0, margeBillbee: 0, dbI: 0, dbII: 0, avgPrice: 5 } });
    expect(await recordPurchases(db.prisma, [{ articleId: a.id, before: 4, after: 10, ek: 3, since: null }], null, NOW)).toBe(1);
    // 6 Stueck x 0,3648 € = 2,19 €
    expect((await db.prisma.purchase.findFirstOrThrow()).buyShipping).toBeCloseTo(2.19, 2);
  });

  it("zaehlt Verkaeufe nicht doppelt, die der kompakte Abruf schon im Bestand verbucht hat", async () => {
    await run(db, fake(prod(4, 2.5), "2099-01-01T10:00:00Z"));
    // Verkauf von 2 Stueck (2099-01-01) steckt schon im Bestand 4: der kompakte Abruf hat ihn spaeter nachgezogen (Bewegung 2099-06-01)
    const a = await db.prisma.article.findFirstOrThrow();
    await db.prisma.stockMovement.create({ data: { articleId: a.id, before: 6, after: 4, at: new Date("2099-06-01T00:00:00Z") } });
    await run(db, fake(prod(10, 2.5), "2099-01-01T10:00:00Z"));
    expect(await db.prisma.purchase.findFirstOrThrow()).toMatchObject({ qty: 6 });
  });
});
