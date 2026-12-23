import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { bereinigePrivatAnzeigen } from "./anzeigenBereinigung";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

describe("Alte Anzeigen-Summen ohne Privatangebote", () => {
  it("rechnet Woche und Bericht neu und läuft nur einmal", async () => {
    const z = (itemId: string, title: string, sold: number, rev: number, fees: number) => ({ itemId, title, price: 10, adImpressions: 100, adClicks: 5, adSold: sold, organicSold: 0, organicImpressions: 0, adRevenue: rev, adFees: fees, rate: 9 });
    await db.prisma.adWeek.create({
      data: {
        weekStart: new Date("2026-12-14T12:00:00Z"), weekEnd: new Date("2026-12-20T12:00:00Z"), offers: 2, adImpressions: 200, adClicks: 10, adSold: 3, organicSold: 0, organicImpressions: 0, adRevenue: 160, adFees: 16,
        rows: { create: [z("1", "Yu-Gi-Oh! ABCD-DE001 Karte", 1, 10, 1), z("2", "Thomas Sabo Charm", 2, 150, 15)] },
      },
    });
    const r = await bereinigePrivatAnzeigen(db.prisma);
    expect(r).toMatchObject({ wochen: 1, privateAngebote: 1 });
    const w = await db.prisma.adWeek.findFirstOrThrow();
    expect(w).toMatchObject({ offers: 1, adSold: 1, adRevenue: 10, adFees: 1 });
    expect(await bereinigePrivatAnzeigen(db.prisma)).toBeNull();
  });
});
