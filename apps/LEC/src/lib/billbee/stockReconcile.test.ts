import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { normalizeArticleName } from "../parsing/name";
import { reconcileStockFromBillbee } from "./stockReconcile";

const CONFIG = { apiKey: "K", user: "u", password: "p", baseUrl: "https://example.test/api/v1" };
const A = "Yu-Gi-Oh! ABCD-DE001 Alpha Rare NM";
const B = "Yu-Gi-Oh! ABCD-DE002 Beta Rare NM";
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
const stamm = (data: unknown[]) => (async () => json({ Paging: { TotalPages: 1 }, Data: data })) as unknown as typeof fetch;

describe("reconcileStockFromBillbee", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  async function seed() {
    const base = { packQty: 1, isCard: true, active: true };
    await db.prisma.article.create({ data: { ...base, nameNormalized: normalizeArticleName(A).normalized, nameRaw: A, stock: 2 } });
    await db.prisma.article.create({ data: { ...base, nameNormalized: normalizeArticleName(B).normalized, nameRaw: B, stock: 1 } });
  }

  it("setzt zu hohe Bestände auf den Billbee-Stand, ohne etwas zu löschen", async () => {
    await seed();
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 0 }, { Id: 2, Title: B, StockCurrent: 1 }]);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r).toMatchObject({ checked: 2, corrected: 1, tooHigh: 1, tooLow: 0 });
    const all = await db.prisma.article.findMany({ orderBy: { nameRaw: "asc" } });
    expect(all.map((a) => [a.stock, a.active])).toEqual([[0, true], [1, true]]);
  });

  it("Probelauf ändert nichts", async () => {
    await seed();
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 0 }, { Id: 2, Title: B, StockCurrent: 1 }]);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {}, dryRun: true });
    expect(r.corrected).toBe(1);
    expect((await db.prisma.article.findFirst({ where: { nameRaw: A } }))!.stock).toBe(2);
  });

  it("lässt Artikel ohne Billbee-Zeile unverändert", async () => {
    await seed();
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 2 }]);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r).toMatchObject({ checked: 1, corrected: 0, notInBillbee: 1 });
    expect((await db.prisma.article.findFirst({ where: { nameRaw: B } }))!.stock).toBe(1);
  });

  it("setzt den Bestand eines verwaisten, inaktiven Artikels ohne Billbee-Zeile auf 0, ohne ihn zu löschen; aktive ohne Zeile bleiben", async () => {
    await seed();
    const alt = "Yu-Gi-Oh! ABCD-DE003 Gamma Rare NM";
    await db.prisma.article.create({ data: { packQty: 1, isCard: true, active: false, nameNormalized: normalizeArticleName(alt).normalized, nameRaw: alt, stock: 2 } });
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 2 }]);
    const probe = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {}, dryRun: true });
    expect(probe.verwaistAufNull).toBe(1);
    expect((await db.prisma.article.findFirst({ where: { nameRaw: alt } }))!.stock).toBe(2);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r).toMatchObject({ verwaistAufNull: 1, notInBillbee: 1 });
    expect((await db.prisma.article.findFirst({ where: { nameRaw: alt } }))).toMatchObject({ stock: 0, active: false });
    expect((await db.prisma.article.findFirst({ where: { nameRaw: B } }))!.stock).toBe(1);
    const log = await db.prisma.appSetting.findFirst({ where: { key: { startsWith: "verwaist-bestand-" } } });
    expect(JSON.parse(log!.value)).toMatchObject([{ name: alt, before: 2 }]);
  });

  it("lässt in Billbee nur deaktivierte Artikel unberührt (Bestand bleibt)", async () => {
    await seed();
    const alt = "Yu-Gi-Oh! ABCD-DE003 Gamma Rare NM";
    await db.prisma.article.create({ data: { packQty: 1, isCard: true, active: false, nameNormalized: normalizeArticleName(alt).normalized, nameRaw: alt, stock: 2 } });
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 2 }, { Id: 3, Title: [{ LanguageCode: "DE", Text: alt }], StockCurrent: 2, IsDeactivated: true }]);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r.verwaistAufNull).toBe(0);
    expect((await db.prisma.article.findFirst({ where: { nameRaw: alt } }))!.stock).toBe(2);
  });

  it("nimmt fälschlich genullte, in Billbee nur deaktivierte Artikel aus dem Protokoll zurück", async () => {
    await seed();
    const alt = "Yu-Gi-Oh! ABCD-DE003 Gamma Rare NM";
    const art = await db.prisma.article.create({ data: { packQty: 1, isCard: true, active: false, nameNormalized: normalizeArticleName(alt).normalized, nameRaw: alt, stock: 0 } });
    await db.prisma.appSetting.create({ data: { key: "verwaist-bestand-2027-01-02T16:43:00.000Z", value: JSON.stringify([{ id: art.id, name: alt, before: 2 }]) } });
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 2 }, { Id: 3, Title: [{ LanguageCode: "DE", Text: alt }], StockCurrent: 2, IsDeactivated: true }]);
    const r = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect(r).toMatchObject({ wiederhergestellt: 1, verwaistAufNull: 0 });
    expect((await db.prisma.article.findUnique({ where: { id: art.id } }))!.stock).toBe(2);
    expect(await db.prisma.appSetting.findMany({ where: { key: { startsWith: "verwaist-bestand-" } } })).toHaveLength(0);
  });

  it("hebt den Bestand einer eBay-Bestellung, die Billbee noch nicht gebucht hat, nicht wieder an", async () => {
    await db.prisma.article.create({ data: { packQty: 1, isCard: true, active: true, nameNormalized: normalizeArticleName(A).normalized, nameRaw: A, stock: 0 } });
    const art = (await db.prisma.article.findFirst())!;
    await db.prisma.sale.create({ data: { articleId: art.id, soldAt: new Date(), qty: 1, unitPrice: 5, orderRef: "16-1-1", source: "ebay-api" } });
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 1 }]);
    await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect((await db.prisma.article.findFirst())!.stock).toBe(0);
    // Billbee hat die Bestellung geliefert: wieder gilt sein Stand.
    await db.prisma.sale.deleteMany({ where: { orderRef: "16-1-1" } });
    await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    expect((await db.prisma.article.findFirst())!.stock).toBe(1);
  });

  it("bewertet einen Zugang mit dem NEUEN EK, wenn Bestand und EK zusammen kommen", async () => {
    await db.prisma.article.create({ data: { packQty: 1, isCard: true, active: true, nameNormalized: normalizeArticleName(A).normalized, nameRaw: A, stock: 1, currentEk: 2 } });
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 3, CostPrice: 3 }]);
    await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    const p = await db.prisma.purchase.findMany();
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ qty: 2, unitEk: 3 });
    expect((await db.prisma.article.findFirst())!.currentEk).toBe(3);
  });

  it("schreibt einen schon gebuchten Zugang nicht um, wenn danach nur der EK kommt (erst EK, dann Menge)", async () => {
    const a = await db.prisma.article.create({ data: { packQty: 1, isCard: true, active: true, nameNormalized: normalizeArticleName(A).normalized, nameRaw: A, stock: 3, currentEk: 2 } });
    const pu = await db.prisma.purchase.create({ data: { articleId: a.id, date: new Date(), qty: 1, unitEk: 2, source: "Billbee-Abgleich" } });
    const r1 = await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn: stamm([{ Id: 1, Title: A, StockCurrent: 3, CostPrice: 3 }]), minGapMs: 0, sleep: async () => {} });
    expect(r1).toMatchObject({ ekCorrected: 1, purchasesRevalued: 0 });
    expect((await db.prisma.purchase.findUnique({ where: { id: pu.id } }))!.unitEk).toBe(2);
    await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn: stamm([{ Id: 1, Title: A, StockCurrent: 4, CostPrice: 3 }]), minGapMs: 0, sleep: async () => {} });
    const p = await db.prisma.purchase.findMany({ orderBy: { createdAt: "asc" } });
    expect(p.map((x) => [x.qty, x.unitEk])).toEqual([[1, 2], [1, 3]]);
  });

  it("nimmt den bei „Gerade nachbestellt“ angegebenen EK, solange Billbee den EK nicht geändert hat", async () => {
    await db.prisma.article.create({ data: { packQty: 1, isCard: true, active: true, nameNormalized: normalizeArticleName(A).normalized, nameRaw: A, stock: 0, reorderedAt: new Date(), reorderedQty: 3, reorderedEk: 1.5 } });
    const fetchFn = stamm([{ Id: 1, Title: A, StockCurrent: 3 }]);
    await reconcileStockFromBillbee(db.prisma, { config: CONFIG, fetchFn, minGapMs: 0, sleep: async () => {} });
    const p = await db.prisma.purchase.findMany();
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ qty: 3, unitEk: 1.5 });
    expect((await db.prisma.article.findFirst())!).toMatchObject({ reorderedAt: null, reorderedEk: null });
  });
});
