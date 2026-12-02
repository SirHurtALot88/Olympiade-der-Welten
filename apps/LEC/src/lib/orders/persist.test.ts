import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { persistShopOrders, type ResolvedSale } from "./persist";
import { loadOrderList } from "./view";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const NOW = new Date("2026-12-02T12:00:00Z");
const sale = (articleId: string | null, orderRef: string, soldAt: string, unitPrice = 5): ResolvedSale => ({ articleId, nameRaw: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", soldAt: new Date(soldAt), qty: 1, unitPrice, orderRef });

async function article(currentEk: number | null) {
  return db.prisma.article.create({ data: { nameRaw: "Alpha", nameNormalized: "alpha", currentEk, stock: 3 } });
}

describe("EK zum Verkaufszeitpunkt (Review 02.12., B4)", () => {
  it("schreibt den EK beim ersten Speichern fest und ueberschreibt ihn bei spaeteren Abrufen nicht", async () => {
    const a = await article(1.5);
    await persistShopOrders(db.prisma, [sale(a.id, "R1", "2026-12-01T10:00:00Z")], { markNotified: true, now: NOW });
    expect((await db.prisma.shopOrderItem.findMany()).map((i) => i.ekAtSale)).toEqual([1.5]);
    // Nachkauf zu anderem Preis, danach erneuter Abruf derselben Bestellung
    await db.prisma.article.update({ where: { id: a.id }, data: { currentEk: 4 } });
    await persistShopOrders(db.prisma, [sale(a.id, "R1", "2026-12-01T10:00:00Z")], { markNotified: true, now: NOW });
    expect((await db.prisma.shopOrderItem.findMany()).map((i) => i.ekAtSale)).toEqual([1.5]);
    // Eine neue Bestellung bekommt den neuen EK
    await persistShopOrders(db.prisma, [sale(a.id, "R2", "2026-12-02T10:00:00Z")], { markNotified: true, now: NOW });
    const byRef = await db.prisma.shopOrderItem.findMany({ include: { order: true }, orderBy: { order: { ref: "asc" } } });
    expect(byRef.map((i) => [i.order.ref, i.ekAtSale])).toEqual([["R1", 1.5], ["R2", 4]]);
  });
  it("laesst ekAtSale ohne EK im Artikel leer", async () => {
    const a = await article(null);
    await persistShopOrders(db.prisma, [sale(a.id, "R1", "2026-12-01T10:00:00Z"), sale(null, "R3", "2026-12-01T11:00:00Z")], { markNotified: true, now: NOW });
    expect((await db.prisma.shopOrderItem.findMany()).map((i) => i.ekAtSale)).toEqual([null, null]);
  });
});

describe("loadOrderList: Zeitfenster und festgeschriebener EK (B4, B5)", () => {
  it("rechnet mit dem festgeschriebenen EK statt dem heutigen und laedt aeltere erst im groesseren Fenster", async () => {
    const a = await article(1.5);
    await persistShopOrders(db.prisma, [sale(a.id, "NEU", "2026-12-01T10:00:00Z", 6), sale(a.id, "ALT", "2026-10-01T10:00:00Z", 6)], { markNotified: true, now: NOW });
    await db.prisma.article.update({ where: { id: a.id }, data: { currentEk: 5.5 } });
    const r = await loadOrderList(db.prisma, 31, NOW);
    expect(r.orders.map((o) => o.ref)).toEqual(["NEU"]);
    expect(r.older).toBe(1);
    expect(r.orders[0].items[0].ek).toBe(1.5);
    expect(r.orders[0].items[0].line).not.toBeNull();
    const all = await loadOrderList(db.prisma, 90, NOW);
    expect(all.orders.map((o) => o.ref)).toEqual(["NEU", "ALT"]);
    expect(all.older).toBe(0);
  });
});
