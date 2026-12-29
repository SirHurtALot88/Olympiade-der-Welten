import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { nachbuchenOhneEk, PURCHASE_SOURCE } from "../billbee/purchases";
import { applyStichtag, loadStichtagPlan, loadStichtagVergleich, loadZugaengeOhneEk, stichtagPrognose } from "./lotsDb";
import { sollEbayVat } from "./ebayVat";
import { steuerartFuer, teileZu } from "./lots";

const T = 30_000;

/** Cyber Drache MAMS-DE005 (Chris 29.12.2026): Display-Karte ohne EK, 3 verkauft am 23.12., 1 übrig; 29.12. 6 Stück zu 0,40 € zugekauft. */
describe("Gemischte Lose mit Datenbank (Cyber Drache)", () => {
  let db: TestDb;
  let id: string;
  beforeEach(async () => {
    db = await createTestDb();
    const a = await db.prisma.article.create({ data: { nameNormalized: "drache", nameRaw: "DRACHE", stock: 7, currentEk: 0.4, setCode: "MAMS-DE005", ebayItemId: "111", createdAt: new Date("2026-12-15T10:00:00Z") } });
    id = a.id;
    await db.prisma.sale.create({ data: { articleId: id, soldAt: new Date("2026-12-23T05:56:04Z"), qty: 3, unitPrice: 5.99, source: "t" } });
    const o = await db.prisma.shopOrder.create({ data: { ref: "R1", placedAt: new Date("2026-12-23T05:56:04Z") } });
    await db.prisma.shopOrderItem.create({ data: { orderId: o.id, articleId: id, title: "DRACHE", qty: 3, unitPrice: 5.99, ekAtSale: null } });
    await db.prisma.stockMovement.create({ data: { articleId: id, at: new Date("2026-12-23T06:00:37Z"), before: 4, after: 1 } });
    await db.prisma.purchase.create({ data: { articleId: id, date: new Date("2026-12-29T12:45:00Z"), qty: 6, unitEk: 0.4, source: PURCHASE_SOURCE } });
    // ein normaler Artikel ohne Zugang bleibt, wie er ist
    await db.prisma.article.create({ data: { nameNormalized: "display", nameRaw: "DISPLAY", stock: 2, currentEk: null, createdAt: new Date("2026-12-15T10:00:00Z") } });
  }, T);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Vorschau: 1 Stück 19 % ohne EK, 6 Stück § 25a mit 0,40 €; Artikelanzeige und Vergleich nennen beides", async () => {
    const p = await loadStichtagPlan(db.prisma);
    expect(p.rows.map((r) => [r.name, r.topf, r.grund, r.stock, r.ek])).toEqual([
      ["DISPLAY", "19", "neu", 2, null],
      ["DRACHE", "19", "neu", 1, null],
      ["DRACHE", "25a", "zugang_ek", 6, 0.4],
    ]);
    expect(p.gemischt).toBe(1);
    const prog = await stichtagPrognose(db.prisma, id);
    expect(prog?.teile).toEqual([
      { topf: "19", stueck: 1, ek: null, grund: "neu eingestellt ab 12.12.2026 (Display-Ware)" },
      { topf: "25a", stueck: 6, ek: 0.4, grund: "erfasster Zugang mit EK: privat gekauft" },
    ]);
    expect(prog?.grund).toContain("gemischt");
    const v = await loadStichtagVergleich(db.prisma);
    expect(v.anzahl).toBe(1);
    expect(v.zeilen[0].bisher).toMatchObject({ topf: "25a", stueck: 7, ek: 0.4 });
    expect(v.stueck).toEqual({ "19": 1, "25a": 6 });
  }, T);

  it("Festschreiben: zwei Lose; Verkauf zuerst aus 19 (Regelbesteuerung, eBay 19 %), danach § 25a (Differenz, eBay 0 %)", async () => {
    await applyStichtag(db.prisma, new Date("2027-01-01T06:00:00Z"));
    const lots = await db.prisma.stockLot.findMany({ where: { articleId: id }, orderBy: { topf: "asc" } });
    expect(lots.map((l) => [l.topf, l.menge, l.ekBrutto, l.herkunft])).toEqual([
      ["19", 1, null, "stichtag"],
      ["25a", 6, 0.4, "stichtag"],
    ]);
    expect((await sollEbayVat(db.prisma)).get("111")).toBe(19);
    const erst = teileZu(lots, 1);
    expect(steuerartFuer(erst.zuteilung)).toBe(0);
    for (const [lotId, rest] of erst.rest) await db.prisma.stockLot.update({ where: { id: lotId }, data: { rest } });
    expect((await sollEbayVat(db.prisma)).get("111")).toBe(0);
    const danach = teileZu(await db.prisma.stockLot.findMany({ where: { articleId: id } }), 1);
    expect(danach.zuteilung).toMatchObject([{ topf: "25a", qty: 1, ek: 0.4 }]);
    expect(steuerartFuer(danach.zuteilung)).toBe(4);
  }, T);

  it("Hand-Vormerkung „mit USt-Rechnung“ geht vor: ein Topf 19 für alle 7", async () => {
    await db.prisma.appSetting.create({ data: { key: "steuer.ustGekauft", value: JSON.stringify([id]) } });
    const p = await loadStichtagPlan(db.prisma);
    expect(p.rows.filter((r) => r.id === id).map((r) => [r.topf, r.grund, r.stock])).toEqual([["19", "ust", 7]]);
  }, T);
});

describe("Wareneingang nachbuchen, wenn der EK nach der Menge kommt (Chris 29.12.2026)", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, T);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Menge ohne EK, eine Stunde später der erste EK: 6 Stück mit diesem EK nachgebucht, einmal; alte Zugänge und Display bleiben", async () => {
    const now = new Date("2026-12-29T13:45:00Z");
    const a = await db.prisma.article.create({ data: { nameNormalized: "a", nameRaw: "A", stock: 7, currentEk: null } });
    await db.prisma.stockMovement.create({ data: { articleId: a.id, at: new Date("2026-12-23T06:00:00Z"), before: 0, after: 4 } });
    await db.prisma.stockMovement.create({ data: { articleId: a.id, at: new Date("2026-12-29T12:45:00Z"), before: 1, after: 7 } });
    expect(await loadZugaengeOhneEk(db.prisma)).toEqual([]);
    expect(await nachbuchenOhneEk(db.prisma, a.id, 0.4, now)).toBe(6);
    const ps = await db.prisma.purchase.findMany({ where: { articleId: a.id } });
    expect(ps.map((p) => [p.qty, p.unitEk, p.source])).toEqual([[6, 0.4, PURCHASE_SOURCE]]);
    expect(await nachbuchenOhneEk(db.prisma, a.id, 0.4, now)).toBe(0);
    expect(await db.prisma.purchase.count()).toBe(1);
    // ohne EK passiert nichts
    const b = await db.prisma.article.create({ data: { nameNormalized: "b", nameRaw: "B", stock: 3, currentEk: null } });
    await db.prisma.stockMovement.create({ data: { articleId: b.id, at: new Date("2026-12-29T13:00:00Z"), before: 0, after: 3 } });
    expect(await nachbuchenOhneEk(db.prisma, b.id, 0, now)).toBe(0);
    // länger als 6 Stunden her: kein Nachbuchen, aber in der Prüfliste, sobald der Artikel einen EK hat
    expect(await nachbuchenOhneEk(db.prisma, b.id, 1, new Date("2026-12-30T13:00:00Z"))).toBe(0);
    await db.prisma.article.update({ where: { id: b.id }, data: { currentEk: 1 } });
    expect((await loadZugaengeOhneEk(db.prisma)).map((z) => [z.name, z.vorher, z.nachher])).toEqual([["B", 0, 3]]);
  }, T);
});
