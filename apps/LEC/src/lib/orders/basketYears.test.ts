import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadBasketYears } from "./basketYears";

const DB_TEST_TIMEOUT_MS = 30_000;

describe("Warenkorb laufendes Jahr und Vorjahr", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Berliner Jahresgrenze, nur Billbee-Verkäufe mit Bestellnummer", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "a", nameRaw: "A" } });
    const sale = (orderRef: string | null, at: string, qty: number, unitPrice: number, source = "billbee-api") =>
      db.prisma.sale.create({ data: { articleId: a.id, orderRef, soldAt: new Date(at), qty, unitPrice, source } });
    await sale("V1", "2025-06-01T10:00:00Z", 1, 20);
    // 31.12.2025, 23:30 Uhr Berlin = 22:30 UTC → noch 2025
    await sale("V2", "2025-12-31T22:30:00Z", 1, 4);
    // 31.12.2025, 23:30 UTC = 01.01.2026, 0:30 Uhr Berlin → schon 2026
    await sale("N1", "2025-12-31T23:30:00Z", 2, 5);
    await sale("N1", "2025-12-31T23:30:00Z", 1, 3);
    await sale("X", "2026-03-01T10:00:00Z", 1, 99, "csv");
    await sale(null, "2026-03-01T10:00:00Z", 1, 99);
    const r = await loadBasketYears(db.prisma, new Date("2026-12-08T12:00:00Z"));
    expect(r.year).toBe(2026);
    expect(r.current).toMatchObject({ orders: 1, avgBasket: 13, avgItems: 3, shareUnder5: 0 });
    expect(r.previous).toMatchObject({ orders: 2, avgBasket: 12, avgItems: 1, shareUnder5: 0.5 });
  }, DB_TEST_TIMEOUT_MS);
});
