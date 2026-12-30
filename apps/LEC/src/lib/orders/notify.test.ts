import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { notifyNewOrders } from "./notify";
import { sendPushToAll } from "../push/send";

const NOW = new Date("2026-11-28T20:00:00Z");

describe("Meldungen zu neuen Bestellungen", () => {
  let db: TestDb;
  let sent: { endpoint: string; payload: { title: string; body: string; url: string } }[];
  const send = async (sub: { endpoint: string }, payload: string) => {
    sent.push({ endpoint: sub.endpoint, payload: JSON.parse(payload) });
  };

  beforeEach(async () => {
    db = await createTestDb();
    sent = [];
    await db.prisma.pushSubscription.create({ data: { endpoint: "https://push.test/1", p256dh: "p", auth: "a" } });
  });
  afterEach(async () => {
    await db.cleanup();
  });

  async function order(ref: string, hoursAgo: number, notified: boolean, ek: number | null) {
    const art = await db.prisma.article.create({ data: { nameNormalized: `art-${ref}`, nameRaw: `Karte ${ref}`, packQty: 1, isCard: true, active: true, currentEk: ek, stock: 1 } });
    return db.prisma.shopOrder.create({ data: { ref, placedAt: new Date(NOW.getTime() - hoursAgo * 3_600_000), notifiedAt: notified ? NOW : null, items: { create: [{ articleId: art.id, title: art.nameRaw, qty: 1, unitPrice: 6.99 }] } } });
  }

  it("meldet eine neue Bestellung einmal, mit Verkauf, Sternen und Link zur Bestellung", async () => {
    const o = await order("1", 0.2, false, 2);
    const r = await notifyNewOrders(db.prisma, NOW, send);
    expect(r.notified).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0].payload.title).toContain("6,99 €");
    expect(sent[0].payload.title).toContain("★");
    expect(sent[0].payload.url).toBe(`/bestellungen/${o.id}`);
    // zweiter Lauf: nichts mehr zu melden
    expect((await notifyNewOrders(db.prisma, NOW, send)).notified).toBe(0);
    expect(sent).toHaveLength(1);
  });

  it("nennt im Titel den Umsatz inklusive Versand vom Kaeufer wie die Liste (R13): 6,99 € + 6,99 € = 13,98 €", async () => {
    const o = await order("9", 0.2, false, 2);
    await db.prisma.shopOrder.update({ where: { id: o.id }, data: { country: "CH", shippingPaid: 6.99 } });
    await notifyNewOrders(db.prisma, NOW, send);
    expect(sent[0].payload.title).toContain("13,98 €");
  });

  it("sagt bei fehlendem EK 'Gewinn offen' statt Sterne", async () => {
    await order("2", 0.1, false, null);
    await notifyNewOrders(db.prisma, NOW, send);
    expect(sent[0].payload.body).toContain("Gewinn offen");
    expect(sent[0].payload.title).not.toContain("★");
  });

  it("markiert alte Bestellungen nur, meldet sie nicht", async () => {
    await order("3", 72, false, 2);
    const r = await notifyNewOrders(db.prisma, NOW, send);
    expect(r).toEqual({ notified: 0, skippedOld: 1 });
    expect(sent).toHaveLength(0);
    expect((await db.prisma.shopOrder.findUnique({ where: { ref: "3" } }))!.notifiedAt).not.toBeNull();
  });

  it("fasst viele neue Bestellungen zu einer Meldung zusammen", async () => {
    for (let i = 0; i < 6; i++) await order(`b${i}`, 0.1, false, 2);
    await notifyNewOrders(db.prisma, NOW, send);
    expect(sent).toHaveLength(1);
    expect(sent[0].payload.title).toContain("6 neue Bestellungen");
    expect(sent[0].payload.url).toBe("/bestellungen");
  });
  it("haengt das Artikelbild als signierten Link an, wenn der Artikel eins hat", async () => {
    process.env.LEC_AUTH_SECRET = "testgeheimnis";
    const o = await order("img", 0.2, false, 2);
    const it = await db.prisma.shopOrderItem.findFirst({ where: { orderId: o.id } });
    await db.prisma.article.update({ where: { id: it!.articleId! }, data: { imageFile: "x.jpg", imageGuid: "g1" } });
    await notifyNewOrders(db.prisma, NOW, send);
    const img = (sent[0].payload as { image?: string }).image!;
    expect(img).toMatch(new RegExp(`^/api/push-bild/${it!.articleId}\\?t=[0-9a-f]{32}&v=g1$`));
    const t = new URL(img, "https://x").searchParams.get("t");
    const { pushBildGueltig } = await import("../push/bild");
    expect(pushBildGueltig(it!.articleId!, t)).toBe(true);
    expect(pushBildGueltig(it!.articleId!, "0".repeat(32))).toBe(false);
  });
});

describe("sendPushToAll", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  it("entfernt abgelaufene Anmeldungen (410) und zaehlt andere Fehler", async () => {
    await db.prisma.pushSubscription.createMany({ data: [
      { endpoint: "https://push.test/ok", p256dh: "p", auth: "a" },
      { endpoint: "https://push.test/gone", p256dh: "p", auth: "a" },
      { endpoint: "https://push.test/err", p256dh: "p", auth: "a" },
    ] });
    const send = async (sub: { endpoint: string }) => {
      if (sub.endpoint.endsWith("gone")) throw Object.assign(new Error("gone"), { statusCode: 410 });
      if (sub.endpoint.endsWith("err")) throw Object.assign(new Error("boom"), { statusCode: 500 });
    };
    const r = await sendPushToAll(db.prisma, { title: "t", body: "b", url: "/" }, send);
    expect(r).toEqual({ sent: 1, removed: 1, failed: 1 });
    expect(await db.prisma.pushSubscription.count()).toBe(2);
  });
});
