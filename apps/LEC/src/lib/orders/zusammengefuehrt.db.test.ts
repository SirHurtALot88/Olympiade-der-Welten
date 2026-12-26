import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { ladeZusammengefuehrt, raeumeZusammengefuehrteAuf } from "./zusammengefuehrt";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const now = new Date("2026-12-26T12:00:00Z");
const ab = new Date("2026-01-01T00:00:00Z");

async function bestellung(ref: string, am: string, billbeeId: string | null) {
  await db.prisma.shopOrder.create({ data: { ref, billbeeId, placedAt: new Date(am), items: { create: [{ title: "Rihan", qty: 1, unitPrice: 14.99 }] } } });
}

describe("zusammengefasste Bestellungen", () => {
  it("nimmt eine von Billbee nicht mehr gelieferte Bestellung samt Einzelverkaeufen heraus und protokolliert sie", async () => {
    for (let i = 0; i < 10; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    await bestellung("ALT", "2026-12-25T20:59:00Z", "999");
    const art = await db.prisma.article.create({ data: { nameRaw: "Rihan", nameNormalized: "rihan" } as never });
    await db.prisma.sale.create({ data: { articleId: art.id, soldAt: new Date("2026-12-25T20:59:00Z"), qty: 1, unitPrice: 14.99, orderRef: "ALT", source: "ebay-api" } });
    const r = await raeumeZusammengefuehrteAuf(db.prisma, Array.from({ length: 10 }, (_, i) => `B${i}`), ab, now);
    expect(r.entfernt).toEqual(["ALT"]);
    expect(await db.prisma.shopOrder.count({ where: { ref: "ALT" } })).toBe(0);
    expect(await db.prisma.sale.count({ where: { orderRef: "ALT" } })).toBe(0);
    expect(await db.prisma.shopOrder.count()).toBe(10);
    const log = await ladeZusammengefuehrt(db.prisma);
    expect(log.map((e) => e.ref)).toEqual(["ALT"]);
    expect(log[0].items[0]).toMatchObject({ title: "Rihan", qty: 1, unitPrice: 14.99 });
  });

  it("laesst eine ganz frische reine eBay-Bestellung stehen (Billbee hat noch Zeit)", async () => {
    for (let i = 0; i < 10; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    await bestellung("NEU", "2026-12-26T09:00:00Z", null);
    const r = await raeumeZusammengefuehrteAuf(db.prisma, Array.from({ length: 10 }, (_, i) => `B${i}`), ab, now);
    expect(r.entfernt).toEqual([]);
    expect(await db.prisma.shopOrder.count({ where: { ref: "NEU" } })).toBe(1);
  });

  it("entfernt nichts, wenn auf einmal viel fehlt (unvollstaendiger Abruf)", async () => {
    for (let i = 0; i < 40; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    const r = await raeumeZusammengefuehrteAuf(db.prisma, Array.from({ length: 5 }, (_, i) => `B${i}`), ab, now);
    expect(r.uebersprungen).toBe(true);
    expect(await db.prisma.shopOrder.count()).toBe(40);
  });
});
