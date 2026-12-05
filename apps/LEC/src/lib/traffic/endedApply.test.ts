import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { applyEndedFromStoredReport } from "./endedApply";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const REPORT = new Date("2026-11-29T12:00:00Z");

async function seed(n: number, withTraffic: number) {
  for (let i = 0; i < n; i++) {
    await db.prisma.article.create({
      data: {
        nameNormalized: `karte-${i}`,
        nameRaw: `Karte ${i}`,
        ebayItemId: String(100000000 + i),
        createdAt: new Date("2026-06-01T00:00:00Z"),
        ...(i < withTraffic ? { trafficAt: REPORT, trafficViews: 5, trafficImpressions: 50, trafficSold: 0 } : {}),
      },
    });
  }
}

describe("applyEndedFromStoredReport", () => {
  it("blendet Artikel aus, die im gespeicherten Bericht fehlen, und rechnet nur einmal je Bericht", async () => {
    await seed(130, 120);
    const r = await applyEndedFromStoredReport(db.prisma);
    expect(r).toMatchObject({ ended: 10, relisted: 0, skipped: null });
    expect(await db.prisma.article.count({ where: { hidden: true, ebayEndedAt: { not: null } } })).toBe(10);
    // von Hand wieder eingeblendet: bleibt eingeblendet, weil der Merker die zweite Auswertung verhindert
    await db.prisma.article.updateMany({ where: { hidden: true }, data: { hidden: false } });
    expect(await applyEndedFromStoredReport(db.prisma)).toBeNull();
    expect(await db.prisma.article.count({ where: { hidden: true } })).toBe(0);
  });
  it("ohne Bericht oder mit zu kleinem Bericht passiert nichts", async () => {
    await seed(130, 0);
    expect(await applyEndedFromStoredReport(db.prisma)).toBeNull();
    await db.prisma.article.updateMany({ where: { nameNormalized: { in: ["karte-1", "karte-2"] } }, data: { trafficAt: REPORT } });
    const r = await applyEndedFromStoredReport(db.prisma);
    expect(r?.ended).toBe(0);
    expect(r?.skipped).toContain("zu klein");
    expect(await db.prisma.article.count({ where: { hidden: true } })).toBe(0);
  });
});
