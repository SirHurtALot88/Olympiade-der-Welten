import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { fullSyncStale } from "./runner";

const DB_TEST_TIMEOUT_MS = 30_000;

describe("Voller Billbee-Abruf nur einmal am Tag", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("fällig ohne vorherigen Lauf und nach mehr als 20 Stunden, sonst nicht", async () => {
    const now = new Date("2026-12-08T18:00:00Z");
    expect(await fullSyncStale(db.prisma, now)).toBe(true);
    await db.prisma.importBatch.create({ data: { kind: "billbee_artikel", fileName: "Billbee-API", rowCount: 1, matchedCount: 1, unmatchedCount: 0, createdAt: new Date("2026-12-08T04:05:00Z") } });
    expect(await fullSyncStale(db.prisma, now)).toBe(false);
    expect(await fullSyncStale(db.prisma, new Date("2026-12-09T03:00:00Z"))).toBe(true);
  }, DB_TEST_TIMEOUT_MS);

  it("ein Datei-Import zählt nicht als voller API-Abruf", async () => {
    await db.prisma.importBatch.create({ data: { kind: "billbee_artikel", fileName: "export.csv", rowCount: 1, matchedCount: 1, unmatchedCount: 0 } });
    expect(await fullSyncStale(db.prisma)).toBe(true);
  }, DB_TEST_TIMEOUT_MS);
});
