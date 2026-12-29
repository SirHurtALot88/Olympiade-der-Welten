import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BillbeeClient } from "../billbee/client";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { applyStichtag } from "./lotsDb";
import { loadKontrollliste, runOrderTax, setVatModeAuto, VAT_MODE_DIFF, VAT_MODE_REGEL } from "./orderTax";

const DB_TEST_TIMEOUT_MS = 30_000;
const JAN = new Date("2027-01-05T10:00:00Z");

/** Billbee im Speicher: PATCH /orders/{id} merkt sich den Steuermodus. */
function fakeBillbee(opts: { fail?: boolean; answer?: number } = {}) {
  const set = new Map<string, number>();
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url));
    const id = decodeURIComponent(u.pathname.split("/").pop()!);
    if (init?.method === "PATCH" && u.pathname.includes("/orders/")) {
      if (opts.fail) return new Response(JSON.stringify({ ErrorMessage: "kaputt" }), { status: 400 });
      const body = JSON.parse(String(init.body)) as { VatMode: number };
      set.set(id, body.VatMode);
      return new Response(JSON.stringify({ Data: { BillBeeOrderId: Number(id), VatMode: opts.answer ?? body.VatMode } }));
    }
    return new Response("?", { status: 404 });
  }) as unknown as typeof fetch;
  const client = new BillbeeClient({ apiKey: "k", user: "u", password: "p", baseUrl: "https://app.billbee.io/api/v1" }, { fetchFn, minGapMs: 0, maxRetries: 0, sleep: async () => undefined });
  return { client, set };
}

describe("Steuerart je Bestellung ab 01.01.2027", () => {
  let db: TestDb;
  let display: string;
  let alt: string;
  const order = (ref: string, billbeeId: string, items: { articleId: string | null; qty: number }[], country: string | null = "DE", placedAt = JAN) =>
    db.prisma.shopOrder.create({ data: { ref, billbeeId, placedAt, country, items: { create: items.map((i) => ({ articleId: i.articleId, title: ref, qty: i.qty, unitPrice: 5 })) } } });

  beforeEach(async () => {
    db = await createTestDb();
    // Set-Erscheinungsdaten (sonst gilt jedes Set als unbekannt → Topf 19).
    await db.prisma.appSetting.create({ data: { key: "ygo.setDates", value: JSON.stringify({ at: "2026-12-08T00:00:00.000Z", dates: { JUSH: "2025-07-31" } }) } });
    display = (await db.prisma.article.create({ data: { nameNormalized: "display", nameRaw: "Display", stock: 2, currentEk: null, setCode: "JUSH-DE001", createdAt: new Date("2026-11-01T12:00:00Z") } })).id;
    alt = (await db.prisma.article.create({ data: { nameNormalized: "alt", nameRaw: "Alt", stock: 3, currentEk: 0.5, setCode: "JUSH-DE002", createdAt: new Date("2026-11-01T12:00:00Z") } })).id;
    await db.prisma.sale.create({ data: { articleId: alt, soldAt: new Date("2025-01-01T10:00:00Z"), qty: 1, unitPrice: 3, source: "t" } });
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("vor dem 01.01.2027 und ohne Stichtag passiert nichts", async () => {
    const { client, set } = fakeBillbee();
    expect((await runOrderTax(db.prisma, client, new Date("2026-12-31T12:00:00Z"))).skipped).toBe("vor dem 01.01.2027");
    expect((await runOrderTax(db.prisma, client, JAN)).skipped).toBe("Stichtag noch nicht festgeschrieben");
    expect(set.size).toBe(0);
  }, DB_TEST_TIMEOUT_MS);

  it("nur § 25a → Differenz, Display oder gemischt → Regel; Lose werden abgebucht, Kontrollliste zeigt den Stand", async () => {
    await applyStichtag(db.prisma, JAN);
    await order("A-1", "101", [{ articleId: alt, qty: 2 }]);
    await order("A-2", "102", [{ articleId: display, qty: 1 }]);
    await order("A-3", "103", [{ articleId: alt, qty: 1 }, { articleId: display, qty: 1 }]);
    // Vor 2027 bestellt: gehört nicht dazu.
    await order("A-0", "100", [{ articleId: alt, qty: 1 }], "DE", new Date("2026-12-30T10:00:00Z"));
    const { client, set } = fakeBillbee();
    const r = await runOrderTax(db.prisma, client, JAN);
    expect(r).toMatchObject({ zugeteilt: 3, gesetzt: 3, fehler: 0 });
    expect(Object.fromEntries(set)).toEqual({ "101": VAT_MODE_DIFF, "102": VAT_MODE_REGEL, "103": VAT_MODE_REGEL });
    const lots = await db.prisma.stockLot.findMany();
    expect(lots.find((l) => l.articleId === alt)?.rest).toBe(0);
    expect(lots.find((l) => l.articleId === display)?.rest).toBe(0);
    const k = await loadKontrollliste(db.prisma, JAN);
    expect(k.map((x) => [x.ref, x.status, x.stueck19, x.stueck25a]).sort()).toEqual([
      ["A-1", "gesetzt", 0, 2],
      ["A-2", "gesetzt", 1, 0],
      ["A-3", "gesetzt", 1, 1],
    ]);
    // Zweiter Lauf: nichts doppelt.
    expect(await runOrderTax(db.prisma, client, JAN)).toMatchObject({ zugeteilt: 0, gesetzt: 0 });
  }, DB_TEST_TIMEOUT_MS);

  it("Jahreswechsel: maßgeblich ist das Versanddatum (Dezember bestellt, ab 01.01. versendet = zugeteilt)", async () => {
    await applyStichtag(db.prisma, JAN);
    const mk = (ref: string, billbeeId: string, placedAt: string, shippedAt: string | null) =>
      db.prisma.shopOrder.create({ data: { ref, billbeeId, placedAt: new Date(placedAt), shippedAt: shippedAt ? new Date(shippedAt) : null, country: "DE", items: { create: [{ articleId: alt, qty: 1, title: ref, unitPrice: 5 }] } } });
    await mk("W-JAN", "401", "2026-12-30T10:00:00Z", "2027-01-03T09:00:00Z"); // Dezember bestellt, Januar versendet: zuteilen
    await mk("W-DEZ", "402", "2026-12-30T10:00:00Z", "2026-12-31T09:00:00Z"); // im Dezember versendet: nicht
    await mk("W-OHNE", "403", "2026-12-30T10:00:00Z", null); // noch kein Versanddatum: warten
    await mk("W-23", "404", "2026-12-30T10:00:00Z", "2026-12-31T22:59:59Z"); // 31.12. 23:59:59 Berlin: nicht
    await mk("W-00", "405", "2026-12-30T10:00:00Z", "2026-12-31T23:00:00Z"); // 01.01. 00:00:00 Berlin: zuteilen
    const { client, set } = fakeBillbee();
    const r = await runOrderTax(db.prisma, client, JAN);
    expect(r).toMatchObject({ zugeteilt: 2, gesetzt: 2, fehler: 0 });
    expect([...set.keys()].sort()).toEqual(["401", "405"]);
    // Zweiter Lauf: nichts doppelt, die wartende Bestellung bleibt draußen ...
    expect(await runOrderTax(db.prisma, client, JAN)).toMatchObject({ zugeteilt: 0, gesetzt: 0 });
    // ... bis Billbee ein Versanddatum im Januar meldet.
    await db.prisma.shopOrder.update({ where: { ref: "W-OHNE" }, data: { shippedAt: new Date("2027-01-04T08:00:00Z") } });
    expect(await runOrderTax(db.prisma, client, JAN)).toMatchObject({ zugeteilt: 1, gesetzt: 1 });
    expect(set.has("403")).toBe(true);
    // Storniert: die Stücke gehen zurück ins Los, auch bei einer im Dezember bestellten Bestellung.
    const vorher = (await db.prisma.stockLot.findMany({ where: { articleId: alt } })).reduce((n, l) => n + l.rest, 0);
    await db.prisma.shopOrder.delete({ where: { ref: "W-JAN" } });
    expect(await runOrderTax(db.prisma, client, JAN)).toMatchObject({ storniert: 1 });
    expect((await db.prisma.stockLot.findMany({ where: { articleId: alt } })).reduce((n, l) => n + l.rest, 0)).toBe(vorher + 1);
  }, DB_TEST_TIMEOUT_MS);

  it("vor dem 01.01.2027 geht auch bei Januar-Versanddatum nichts an Billbee", async () => {
    await applyStichtag(db.prisma, JAN);
    await db.prisma.shopOrder.create({ data: { ref: "V-1", billbeeId: "501", placedAt: new Date("2026-12-30T10:00:00Z"), shippedAt: new Date("2027-01-03T09:00:00Z"), country: "DE", items: { create: [{ articleId: alt, qty: 1, title: "V-1", unitPrice: 5 }] } } });
    const { client, set } = fakeBillbee();
    expect((await runOrderTax(db.prisma, client, new Date("2026-12-31T12:00:00Z"))).skipped).toBe("vor dem 01.01.2027");
    expect(set.size).toBe(0);
  }, DB_TEST_TIMEOUT_MS);

  it("mehr verkauft als Lose da: der Rest zählt als 19 % (Regel)", async () => {
    await applyStichtag(db.prisma, JAN);
    await order("B-1", "201", [{ articleId: alt, qty: 5 }]);
    const { client, set } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    expect(set.get("201")).toBe(VAT_MODE_REGEL);
  }, DB_TEST_TIMEOUT_MS);

  it("Drittland: zugeteilt, aber LEC schreibt nichts", async () => {
    await applyStichtag(db.prisma, JAN);
    await order("C-1", "301", [{ articleId: alt, qty: 1 }], "CH");
    const { client, set } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    expect(set.size).toBe(0);
    expect((await loadKontrollliste(db.prisma, JAN))[0].status).toBe("ausland");
  }, DB_TEST_TIMEOUT_MS);

  it("Notschalter aus: zuteilen ja, schreiben nein; Fehler und Abweichung werden gemeldet", async () => {
    await applyStichtag(db.prisma, JAN);
    await order("D-1", "401", [{ articleId: alt, qty: 1 }]);
    await setVatModeAuto(db.prisma, false);
    const off = fakeBillbee();
    expect((await runOrderTax(db.prisma, off.client, JAN)).skipped).toMatch(/Notschalter/);
    expect(off.set.size).toBe(0);
    await setVatModeAuto(db.prisma, true);
    await runOrderTax(db.prisma, fakeBillbee({ fail: true }).client, JAN);
    expect((await loadKontrollliste(db.prisma, JAN))[0].status).toBe("fehler");
    await runOrderTax(db.prisma, fakeBillbee({ answer: 0 }).client, JAN);
    expect((await loadKontrollliste(db.prisma, JAN))[0]).toMatchObject({ status: "abweichend", vatModeSet: 0 });
  }, DB_TEST_TIMEOUT_MS);

  it("storniert: Bestellung verschwindet, Stücke gehen zurück in die Lose", async () => {
    await applyStichtag(db.prisma, JAN);
    await order("E-1", "501", [{ articleId: alt, qty: 2 }]);
    const { client } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    await db.prisma.shopOrder.delete({ where: { ref: "E-1" } });
    expect((await runOrderTax(db.prisma, client, JAN)).storniert).toBe(1);
    expect((await db.prisma.stockLot.findFirst({ where: { articleId: alt } }))?.rest).toBe(3);
    expect(await loadKontrollliste(db.prisma, JAN)).toEqual([]);
  }, DB_TEST_TIMEOUT_MS);
});
