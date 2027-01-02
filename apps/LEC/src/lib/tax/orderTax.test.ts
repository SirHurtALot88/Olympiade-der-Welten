import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BillbeeClient } from "../billbee/client";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { applyStichtag } from "./lotsDb";
import { loadKontrollliste, loadSteuerartStand, pruefeSatzJePosition, runOrderTax, setVatModeAuto, VAT_MODE_DIFF, VAT_MODE_REGEL } from "./orderTax";

const DB_TEST_TIMEOUT_MS = 30_000;
const JAN = new Date("2027-01-05T10:00:00Z");

/** Billbee im Speicher: PATCH /orders/{id} merkt sich den Steuermodus. */
const REFS = new Map<string, string>();

function fakeBillbee(opts: { fail?: boolean; answer?: number } = {}) {
  const set = new Map<string, number>();
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url));
    const id = decodeURIComponent(u.pathname.split("/").pop()!);
    if (init?.method === "POST" && u.pathname.endsWith("/tags")) return new Response("{}");
    if ((init?.method ?? "GET") === "GET" && u.pathname.includes("/orders/")) return new Response(JSON.stringify({ Data: { BillBeeOrderId: Number(id), OrderNumber: REFS.get(id) ?? "?" } }));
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
    (REFS.set(billbeeId, ref), db.prisma.shopOrder.create({ data: { ref, billbeeId, placedAt, country, items: { create: items.map((i) => ({ articleId: i.articleId, title: ref, qty: i.qty, unitPrice: 5 })) } } }));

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

  it("Verkauf eines unbestätigten Stücks: § 25a mit dem eingetragenen EK statt still 19 %, Display-Artikel bleibt 19 %", async () => {
    await applyStichtag(db.prisma, JAN);
    // Bestand 3 (= Lose), Anstieg um 1 ohne erkennbare Lieferung: unbestätigt, noch ohne Los.
    await db.prisma.article.update({ where: { id: alt }, data: { stock: 4 } });
    await db.prisma.purchase.create({ data: { articleId: alt, date: JAN, qty: 1, unitEk: 0.5, source: "Billbee-Abgleich", status: "unbestaetigt" } });
    await order("U-1", "201", [{ articleId: alt, qty: 4 }]);
    const { client, set } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    const t = await db.prisma.orderTax.findUniqueOrThrow({ where: { ref: "U-1" } });
    const teile = JSON.parse(t.lots) as { topf: string; qty: number; lotId: string | null; ek: number | null }[];
    expect(teile.every((z) => z.topf === "25a")).toBe(true);
    expect(teile.reduce((a, z) => a + z.qty, 0)).toBe(4);
    expect(teile.find((z) => z.lotId === null)).toMatchObject({ qty: 1, ek: 0.5 });
    expect(t.expected).toBe(VAT_MODE_DIFF);
    expect(set.size).toBe(1);
  }, DB_TEST_TIMEOUT_MS);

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

  it("mehr verkauft als Lose da: der Rest zählt als 19 % (Regel)", async () => {
    await applyStichtag(db.prisma, JAN);
    await order("B-1", "201", [{ articleId: alt, qty: 5 }]);
    const { client, set } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    expect(set.get("201")).toBe(VAT_MODE_REGEL);
  }, DB_TEST_TIMEOUT_MS);

  it("Drittland mit 19er Ware: wie Inland mit Regelbesteuerung gesetzt und geprüft", async () => {
    await applyStichtag(db.prisma, JAN);
    await order("C-1", "301", [{ articleId: display, qty: 1 }], "CH");
    const { client, set } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    expect(set.get("301")).toBe(VAT_MODE_REGEL);
    expect((await loadKontrollliste(db.prisma, JAN))[0].status).toBe("gesetzt");
  }, DB_TEST_TIMEOUT_MS);

  it("Drittland mit reiner § 25a-Ware: LEC setzt die Differenzbesteuerung selbst", async () => {
    await applyStichtag(db.prisma, JAN);
    await order("C-2", "302", [{ articleId: alt, qty: 1 }], "CH");
    const { client, set } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    expect(set.get("302")).toBe(VAT_MODE_DIFF);
    expect((await loadKontrollliste(db.prisma, JAN))[0].status).toBe("gesetzt");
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

describe("Satz je Position aus der Billbee-Antwort", () => {
  const lots = [{ articleId: "a", lotId: "1", topf: "19" as const, qty: 1, ek: null }, { articleId: "b", lotId: "2", topf: "25a" as const, qty: 2, ek: 0.5 }];
  it("stimmt, weicht ab, nicht prüfbar", () => {
    expect(pruefeSatzJePosition(lots, [{ Quantity: 1, TaxIndex: 1 }, { Quantity: 2, TaxIndex: 0 }])).toBe("");
    expect(pruefeSatzJePosition(lots, [{ Quantity: 1, TaxIndex: 0 }, { Quantity: 2, TaxIndex: 0 }])).toMatch(/0 von 3 Stück mit 19 %, laut Töpfen sollten es 1/);
    expect(pruefeSatzJePosition(lots, undefined)).toBeNull();
  });
});

describe("wartende Bestellungen und gemischte Positionen", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("eine Bestellung nur aus eBay (ohne Billbee-Nummer) steht als „wartet“ in der Kontrollliste und im Morgenstand", async () => {
    await db.prisma.shopOrder.create({ data: { ref: "W-1", billbeeId: null, placedAt: JAN, country: "CH", items: { create: [{ articleId: null, title: "Yu-Gi-Oh! Karte", qty: 1, unitPrice: 5 }] } } });
    const k = await loadKontrollliste(db.prisma, JAN);
    expect(k.map((r) => [r.ref, r.status])).toEqual([["W-1", "wartet"]]);
    expect((await loadSteuerartStand(db.prisma)).offen).toBe(1);
  }, DB_TEST_TIMEOUT_MS);
});

describe("Sicherung gegen gerundete Billbee-IDs", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("gehört die ID zu einer anderen Bestellnummer, schreibt LEC nichts und meldet einen Fehler", async () => {
    await db.prisma.appSetting.create({ data: { key: "ygo.setDates", value: JSON.stringify({ at: "2026-12-08T00:00:00.000Z", dates: {} }) } });
    await applyStichtag(db.prisma, JAN);
    const art = await db.prisma.article.create({ data: { nameNormalized: "x", nameRaw: "X", stock: 1, currentEk: null, setCode: "JUSH-DE009", createdAt: new Date("2026-11-01T12:00:00Z") } });
    await db.prisma.shopOrder.create({ data: { ref: "X-1", billbeeId: "999", placedAt: JAN, country: "DE", items: { create: [{ articleId: art.id, title: "X", qty: 1, unitPrice: 5 }] } } });
    REFS.set("999", "ANDERE-1");
    const { client, set } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    expect(set.size).toBe(0);
    const k = (await loadKontrollliste(db.prisma, JAN)).find((r) => r.ref === "X-1");
    expect(k?.status).toBe("fehler");
    expect(k?.detail).toMatch(/gehört zur Bestellung ANDERE-1/);
  }, DB_TEST_TIMEOUT_MS);
});

describe("aktuelle Billbee-Nummer und alte Auslands-Einträge", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("eine korrigierte Billbee-Nummer wird übernommen; ein alter „ausland“-Eintrag wird geschrieben", async () => {
    await db.prisma.appSetting.create({ data: { key: "ygo.setDates", value: JSON.stringify({ at: "2026-12-08T00:00:00.000Z", dates: {} }) } });
    await applyStichtag(db.prisma, JAN);
    const art = await db.prisma.article.create({ data: { nameNormalized: "y", nameRaw: "Y", stock: 1, currentEk: null, setCode: "JUSH-DE008", createdAt: new Date("2026-11-01T12:00:00Z") } });
    await db.prisma.shopOrder.create({ data: { ref: "Y-1", billbeeId: "500", placedAt: JAN, country: "CH", items: { create: [{ articleId: art.id, title: "Y", qty: 1, unitPrice: 5 }] } } });
    REFS.set("500", "Y-1");
    REFS.set("501", "Y-1");
    const { client, set } = fakeBillbee();
    await runOrderTax(db.prisma, client, JAN);
    expect(set.get("500")).toBeDefined();
    // Neue Lage: alter Eintrag „ausland“ mit veralteter Nummer, Bestellung hat jetzt Nummer 501.
    await db.prisma.orderTax.update({ where: { ref: "Y-1" }, data: { status: "ausland", billbeeId: "499", vatModeSet: null } });
    await db.prisma.shopOrder.update({ where: { ref: "Y-1" }, data: { billbeeId: "501" } });
    await runOrderTax(db.prisma, client, JAN);
    expect(set.get("501")).toBeDefined();
    expect((await loadKontrollliste(db.prisma, JAN)).find((r) => r.ref === "Y-1")?.status).toBe("gesetzt");
  }, DB_TEST_TIMEOUT_MS);
});
