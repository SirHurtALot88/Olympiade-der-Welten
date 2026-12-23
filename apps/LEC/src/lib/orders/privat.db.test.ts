import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadOrderList } from "./view";
import { loadMonthRows } from "./archive";
import { loadOrdersContext } from "./view";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

describe("Privatverkäufe in den Bestellungen", () => {
  it("stehen getrennt und zählen nicht in Liste, Summen und Monate", async () => {
    const now = new Date("2026-12-23T12:00:00Z");
    const mk = (ref: string, titel: string, preis: number, am: string) =>
      db.prisma.shopOrder.create({ data: { ref, placedAt: new Date(am), items: { create: [{ title: titel, qty: 1, unitPrice: preis }] } } });
    await mk("A", "Yu-Gi-Oh! RA03-DE056 Einer für Einen Secret Rare NM 1st", 6, "2026-12-23T09:00:00Z");
    await mk("B", "Thomas Sabo Charm Oktopus 925 Silber", 139, "2026-12-23T09:14:21Z");
    await mk("C", "Thomas Sabo Armband", 50, "2026-10-05T09:14:21Z");
    const r = await loadOrderList(db.prisma, 31, now);
    expect(r.orders.map((o) => o.ref)).toEqual(["A"]);
    expect(r.privat.map((o) => o.ref)).toEqual(["B"]);
    const ctx = await loadOrdersContext(db.prisma);
    const monate = await loadMonthRows(db.prisma, ctx, r.since, now);
    expect(monate.find((m) => m.month === "2026-10")?.count).toBe(0);
    expect(monate.find((m) => m.month === "2026-10")?.revenue).toBe(0);
  });
});
