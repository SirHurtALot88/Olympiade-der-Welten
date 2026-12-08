import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { applyStichtag, loadStichtagPlan, STICHTAG_AM } from "./lotsDb";

const DB_TEST_TIMEOUT_MS = 30_000;

describe("Stichtag 31.12.2026 mit Datenbank", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
    const mk = (n: string, stock: number, ek: number | null) => db.prisma.article.create({ data: { nameNormalized: n, nameRaw: n.toUpperCase(), stock, currentEk: ek } });
    const display = await mk("display", 4, 1.5);
    const alt = await mk("alt", 2, 0.3);
    await mk("leer", 0, 1);
    await db.prisma.sale.create({ data: { articleId: alt.id, soldAt: new Date("2025-05-01T10:00:00Z"), qty: 3, unitPrice: 2, source: "t" } });
    void display;
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Vorschau: 0 Verkäufe → 19 %, verkauft → § 25a, ohne Bestand nicht dabei", async () => {
    const p = await loadStichtagPlan(db.prisma);
    expect(p.rows.map((r) => [r.name, r.topf, r.stock])).toEqual([
      ["ALT", "25a", 2],
      ["DISPLAY", "19", 4],
    ]);
    expect(p.summe["19"]).toEqual({ artikel: 1, stueck: 4, ekWert: 6 });
  }, DB_TEST_TIMEOUT_MS);

  it("Festschreiben erst ab 01.01.2027, dann genau einmal", async () => {
    expect(await applyStichtag(db.prisma, new Date("2026-12-31T22:30:00Z"))).toBeNull();
    expect(await db.prisma.stockLot.count()).toBe(0);
    const s = await applyStichtag(db.prisma, new Date("2026-12-31T23:05:00Z"));
    expect(s?.summe["25a"]).toEqual({ artikel: 1, stueck: 2, ekWert: 0.6 });
    const lots = await db.prisma.stockLot.findMany({ orderBy: { topf: "asc" } });
    expect(lots.map((l) => [l.topf, l.menge, l.rest, l.ekBrutto, l.herkunft, l.am.toISOString()])).toEqual([
      ["19", 4, 4, 1.5, "stichtag", STICHTAG_AM.toISOString()],
      ["25a", 2, 2, 0.3, "stichtag", STICHTAG_AM.toISOString()],
    ]);
    await applyStichtag(db.prisma, new Date("2027-01-02T10:00:00Z"));
    expect(await db.prisma.stockLot.count()).toBe(2);
  }, DB_TEST_TIMEOUT_MS);
});
