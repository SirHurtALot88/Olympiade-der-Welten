import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { normalizeArticleName } from "../parsing/name";
import { reconcileStockFromBillbee } from "./stockReconcile";

const CONFIG = { apiKey: "K", user: "u", password: "p", baseUrl: "https://example.test/api/v1" };
const A = "Yu-Gi-Oh! ABCD-DE001 Alpha Rare NM";
const B = "Yu-Gi-Oh! ABCD-DE002 Beta Rare NM";
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
const stamm = (data: unknown[]) => (async () => json({ Paging: { TotalPages: 1 }, Data: data })) as unknown as typeof fetch;

describe("reconcileStockFromBillbee", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  async function seed() {
    const base = { packQty: 1, isCard: true, active: true };
    await db.prisma.article.create({ data: { ...base, nameNormalized: normalizeArticleName(A).normalized, nameRaw: A, stock: 2 } });
    await db.prisma.article.create({ data: { ...base, nameNormalized: normalizeArticleName(B).normalized, nameRaw: B, stock: 1 } });
  }

  it("setzt zu hohe Bestände auf den Billbee-Stand, ohne etwas zu löschen", async () => {
    await seed();
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 0 }, { Id: 2, Title: B, StockCurrent: 1 }]);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r).toMatchObject({ checked: 2, corrected: 1, tooHigh: 1, tooLow: 0 });
    const all = await db.prisma.article.findMany({ orderBy: { nameRaw: "asc" } });
    expect(all.map((a) => [a.stock, a.active])).toEqual([[0, true], [1, true]]);
  });

  it("Probelauf ändert nichts", async () => {
    await seed();
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 0 }, { Id: 2, Title: B, StockCurrent: 1 }]);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {}, dryRun: true });
    expect(r.corrected).toBe(1);
    expect((await db.prisma.article.findFirst({ where: { nameRaw: A } }))!.stock).toBe(2);
  });

  it("lässt Artikel ohne Billbee-Zeile unverändert", async () => {
    await seed();
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 2 }]);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r).toMatchObject({ checked: 1, corrected: 0, notInBillbee: 1 });
    expect((await db.prisma.article.findFirst({ where: { nameRaw: B } }))!.stock).toBe(1);
  });
});
