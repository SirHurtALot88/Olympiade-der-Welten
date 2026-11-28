import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { syncBillbeeProducts } from "./productsSync";

const CONFIG = { apiKey: "K", user: "u", password: "p", baseUrl: "https://example.test/api/v1" };
const A = "Yu-Gi-Oh! ABCD-DE001 Alpha Rare NM";
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

describe("syncBillbeeProducts", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  it("schreibt Bestand, VK, EK und Grenzen, ohne Bestellungen zu laden", async () => {
    const calls: string[] = [];
    const fetchFn = (async (url: URL) => {
      const p = new URL(String(url)).pathname;
      calls.push(p);
      if (p.endsWith("/products")) return json({ Paging: { TotalPages: 1 }, Data: [{ Id: 1, SKU: "A", Title: A, Price: 6.99, CostPrice: 2.5, StockCurrent: 4, StockWarning: 2 }] });
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;
    const r = await syncBillbeeProducts(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r.products).toBe(1);
    expect(calls.every((c) => c.endsWith("/products"))).toBe(true);
    const a = await db.prisma.article.findFirst({ where: { nameRaw: A } });
    expect(a).toMatchObject({ stock: 4, currentVk: 6.99, currentEk: 2.5, minStock: 2, billbeeId: "1", active: true });
  });

  it("bricht ohne Artikel ab, statt alles auszulaufen", async () => {
    await db.prisma.article.create({ data: { nameNormalized: "x", nameRaw: "X", packQty: 1, isCard: true, active: true, stock: 3 } });
    const fetchFn = (async () => json({ Paging: { TotalPages: 1 }, Data: [] })) as unknown as typeof fetch;
    await expect(syncBillbeeProducts(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} })).rejects.toThrow(/keinen Artikel/);
    expect((await db.prisma.article.findFirst({ where: { nameNormalized: "x" } }))!.active).toBe(true);
  });
});
