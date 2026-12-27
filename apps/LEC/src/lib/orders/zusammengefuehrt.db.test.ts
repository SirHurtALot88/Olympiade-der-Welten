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
    await bestellung("ALT", "2026-12-21T20:59:00Z", "999");
    const art = await db.prisma.article.create({ data: { nameRaw: "Rihan", nameNormalized: "rihan" } as never });
    await db.prisma.sale.create({ data: { articleId: art.id, soldAt: new Date("2026-12-21T20:59:00Z"), qty: 1, unitPrice: 14.99, orderRef: "ALT", source: "ebay-api" } });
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

describe("Beleg durch Zielbestellung", () => {
  const geliefert = [...Array.from({ length: 10 }, (_, i) => `B${i}`), "ZIEL"];
  async function mitPositionen(ref: string, am: string, billbeeId: string | null, items: { title: string; qty: number }[]) {
    await db.prisma.shopOrder.create({ data: { ref, billbeeId, placedAt: new Date(am), items: { create: items.map((i) => ({ ...i, unitPrice: 5 })) } } });
  }

  it("entfernt nur, wenn die Positionen in einer bleibenden Bestellung stecken", async () => {
    for (let i = 0; i < 10; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    await mitPositionen("ZIEL", "2026-12-25T16:57:00Z", "1", [{ title: "Rihan", qty: 1 }, { title: "Maskerena", qty: 2 }]);
    await mitPositionen("QUELLE", "2026-12-25T20:59:00Z", "2", [{ title: "Rihan", qty: 1 }]);
    await mitPositionen("ECHT", "2026-12-25T21:00:00Z", "3", [{ title: "Samsara", qty: 2 }]);
    const r = await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect(r.entfernt).toEqual(["QUELLE"]);
    expect(r.ohneZiel).toEqual(["ECHT"]);
    expect(await db.prisma.shopOrder.count({ where: { ref: "ECHT" } })).toBe(1);
  });

  it("zu kleine Menge im Ziel ist kein Beleg", async () => {
    for (let i = 0; i < 10; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    await mitPositionen("ZIEL", "2026-12-25T16:57:00Z", "1", [{ title: "Rihan", qty: 1 }]);
    await mitPositionen("QUELLE", "2026-12-25T20:59:00Z", "2", [{ title: "Rihan", qty: 2 }]);
    const r = await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect(r.entfernt).toEqual([]);
    expect(r.ohneZiel).toEqual(["QUELLE"]);
  });

  it("holt eine frueher ohne Beleg entfernte Bestellung aus dem Protokoll zurueck", async () => {
    for (let i = 0; i < 10; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    await db.prisma.appSetting.create({ data: { key: "bestellungen.zusammengefuehrt", value: JSON.stringify([{ ref: "ALT1", placedAt: "2026-12-22T12:32:00.000Z", entferntAm: "2026-12-27T06:41:00.000Z", items: [{ title: "Samsara", qty: 2, unitPrice: 4.99 }] }]) } });
    const r = await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect(r.wiederhergestellt).toEqual(["ALT1"]);
    const o = await db.prisma.shopOrder.findUnique({ where: { ref: "ALT1" }, include: { items: true } });
    expect(o?.items).toHaveLength(1);
    expect(o?.items[0]).toMatchObject({ qty: 2, unitPrice: 4.99 });
    expect((await ladeZusammengefuehrt(db.prisma))[0].wiederhergestellt).toBeTruthy();
    // zweiter Lauf: bleibt stehen, wird nicht wieder entfernt
    const r2 = await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect(r2.entfernt).toEqual([]);
    expect(await db.prisma.shopOrder.count({ where: { ref: "ALT1" } })).toBe(1);
  });
});

describe("Käufer-Vergleich", () => {
  const geliefert = [...Array.from({ length: 10 }, (_, i) => `B${i}`), "ZIEL"];
  async function pos(ref: string, am: string, billbeeId: string | null) {
    await db.prisma.shopOrder.create({ data: { ref, billbeeId, placedAt: new Date(am), items: { create: [{ title: "Maskerade", qty: 1, unitPrice: 14.99 }] } } });
  }
  async function kaeufer(m: Record<string, string>) {
    await db.prisma.appSetting.create({ data: { key: "bestellungen.kaeufer", value: JSON.stringify(m) } });
  }

  it("gleiche Karte bei einem anderen Käufer ist kein Beleg", async () => {
    for (let i = 0; i < 10; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    await pos("ZIEL", "2026-12-14T11:09:00Z", "1");
    await pos("QUELLE", "2026-12-14T13:03:00Z", "2");
    await kaeufer({ ZIEL: "anna|10115", QUELLE: "bert|20095" });
    const r = await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect(r.entfernt).toEqual([]);
    expect(r.ohneZiel).toEqual(["QUELLE"]);
  });

  it("gleicher Käufer ist ein Beleg", async () => {
    for (let i = 0; i < 10; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    await pos("ZIEL", "2026-12-14T11:09:00Z", "1");
    await pos("QUELLE", "2026-12-14T13:03:00Z", "2");
    await kaeufer({ ZIEL: "anna|10115", QUELLE: "anna|10115" });
    const r = await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect(r.entfernt).toEqual(["QUELLE"]);
  });

  it("holt 13-15560-09782 einmalig zurück und entfernt sie nicht wieder", async () => {
    for (let i = 0; i < 10; i++) await bestellung(`B${i}`, "2026-12-20T10:00:00Z", String(i));
    await pos("ZIEL", "2026-12-14T11:09:00Z", "1");
    await db.prisma.appSetting.create({ data: { key: "bestellungen.zusammengefuehrt", value: JSON.stringify([{ ref: "13-15560-09782", placedAt: "2026-12-14T13:03:59.000Z", entferntAm: "2026-12-27T06:41:00.000Z", items: [{ title: "Maskerade", qty: 1, unitPrice: 14.99 }] }]) } });
    const r = await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect(r.wiederhergestellt).toEqual(["13-15560-09782"]);
    const r2 = await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect(r2.entfernt).toEqual([]);
    expect(await db.prisma.shopOrder.count({ where: { ref: "13-15560-09782" } })).toBe(1);
    expect((await db.prisma.shopOrder.findUnique({ where: { ref: "13-15560-09782" } }))?.shippingPaid).toBe(6.49);
    // schon früher ohne Versand zurückgeholt: wird nachgetragen
    await db.prisma.shopOrder.update({ where: { ref: "13-15560-09782" }, data: { shippingPaid: null } });
    await raeumeZusammengefuehrteAuf(db.prisma, geliefert, ab, now);
    expect((await db.prisma.shopOrder.findUnique({ where: { ref: "13-15560-09782" } }))?.shippingPaid).toBe(6.49);
  });
});
