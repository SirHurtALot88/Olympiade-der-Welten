import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { applyStichtag, loadPrivatGekauft, loadStichtagPlan, loadUstGekauft, setzeTopfVonHand, STICHTAG_AM, stichtagPrognose } from "./lotsDb";
import { buildSetDates, refreshSetDates, setPrefix } from "./setDates";

const DB_TEST_TIMEOUT_MS = 30_000;

describe("Stichtag 31.12.2026 mit Datenbank", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
    const mk = (n: string, stock: number, ek: number | null, setCode: string | null = "JUSH-DE017") =>
      db.prisma.article.create({ data: { nameNormalized: n, nameRaw: n.toUpperCase(), stock, currentEk: ek, setCode, createdAt: new Date("2026-11-01T12:00:00Z") } });
    await mk("display", 4, null);
    const alt = await mk("alt", 2, 0.3);
    const sammlung = await mk("sammlung", 1, 0, "LOB-DE001");
    await mk("leer", 0, 1);
    for (const a of [alt, sammlung]) await db.prisma.sale.create({ data: { articleId: a.id, soldAt: new Date("2025-05-01T10:00:00Z"), qty: 3, unitPrice: 2, source: "t" } });
    const sets = [
      { set_code: "JUSH", tcg_date: "2025-07-31" },
      { set_code: "LOB", tcg_date: "2023-04-20" },
      { set_code: "LOB", tcg_date: "2002-03-08" },
      ...Array.from({ length: 120 }, (_, i) => ({ set_code: `X${i}`, tcg_date: "2020-01-01" })),
    ];
    await refreshSetDates(db.prisma, (async () => new Response(JSON.stringify(sets))) as unknown as typeof fetch, new Date("2026-12-08T10:00:00Z"));
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Vorschau (Regel 12.12., EK-Regel 13.12.): 0 Verkäufe → 19 %, verkauft → § 25a (auch alte Edition), ab 12.12. neu ohne EK → 19 %, mit EK → § 25a, ohne Bestand nicht dabei", async () => {
    const neu = await db.prisma.article.create({ data: { nameNormalized: "neu", nameRaw: "NEU", stock: 5, currentEk: null, setCode: "JUSH-DE020", createdAt: new Date("2026-12-12T09:00:00Z") } });
    await db.prisma.sale.create({ data: { articleId: neu.id, soldAt: new Date("2026-12-20T10:00:00Z"), qty: 1, unitPrice: 2, source: "t" } });
    await db.prisma.article.create({ data: { nameNormalized: "riss", nameRaw: "RISS", stock: 3, currentEk: 2, setCode: "GLVI-DE001", createdAt: new Date("2026-12-12T09:00:00Z") } });
    const p = await loadStichtagPlan(db.prisma);
    expect(p.rows.map((r) => [r.name, r.topf, r.grund, r.stock])).toEqual([
      ["ALT", "25a", "nachkauf", 2],
      ["DISPLAY", "19", "display", 4],
      ["NEU", "19", "neu", 5],
      ["RISS", "25a", "neu_ek", 3],
      ["SAMMLUNG", "25a", "nachkauf", 1],
    ]);
    expect(p.summe["19"]).toEqual({ artikel: 2, stueck: 9, ekWert: 0 });
  }, DB_TEST_TIMEOUT_MS);

  it("Haken „privat gekauft“ zeigt den Topf; gegen die Regel wird von Hand vorgemerkt, zurück zur Regel löscht die Vormerkung", async () => {
    const alt = (await db.prisma.article.findFirst({ where: { nameNormalized: "alt" } }))!.id;
    const display = (await db.prisma.article.findFirst({ where: { nameNormalized: "display" } }))!.id;
    expect(await stichtagPrognose(db.prisma, alt)).toMatchObject({ topf: "25a", privat: true, vonHand: false });
    expect(await stichtagPrognose(db.prisma, display)).toMatchObject({ topf: "19", privat: false, vonHand: false });
    await setzeTopfVonHand(db.prisma, alt, false);
    await setzeTopfVonHand(db.prisma, display, true);
    expect(await stichtagPrognose(db.prisma, alt)).toMatchObject({ topf: "19", privat: false, vonHand: true });
    expect(await stichtagPrognose(db.prisma, display)).toMatchObject({ topf: "25a", privat: true, vonHand: true });
    expect([...(await loadUstGekauft(db.prisma))]).toEqual([alt]);
    expect([...(await loadPrivatGekauft(db.prisma))]).toEqual([display]);
    await setzeTopfVonHand(db.prisma, alt, true);
    await setzeTopfVonHand(db.prisma, display, false);
    expect((await loadUstGekauft(db.prisma)).size + (await loadPrivatGekauft(db.prisma)).size).toBe(0);
  }, DB_TEST_TIMEOUT_MS);

  it("Set-Daten: Präfix, frühestes Datum bei Neuauflagen, Neuladen höchstens alle 7 Tage", async () => {
    expect(setPrefix("RA02-DE009")).toBe("RA02");
    expect(setPrefix(null)).toBeNull();
    expect(buildSetDates([{ set_code: "LOB", tcg_date: "2023-04-20" }, { set_code: "LOB", tcg_date: "2002-03-08" }, { set_code: "", tcg_date: "x" }])).toEqual({ LOB: "2002-03-08" });
    let calls = 0;
    const f = (async () => {
      calls++;
      return new Response("[]");
    }) as unknown as typeof fetch;
    expect(await refreshSetDates(db.prisma, f, new Date("2026-12-10T10:00:00Z"))).toBe(false);
    expect(calls).toBe(0);
  }, DB_TEST_TIMEOUT_MS);

  it("Festschreiben erst ab 01.01.2027, dann genau einmal", async () => {
    expect(await applyStichtag(db.prisma, new Date("2026-12-31T22:30:00Z"))).toBeNull();
    expect(await db.prisma.stockLot.count()).toBe(0);
    const s = await applyStichtag(db.prisma, new Date("2026-12-31T23:05:00Z"));
    expect(s?.summe["25a"]).toEqual({ artikel: 2, stueck: 3, ekWert: 0.6 });
    const lots = await db.prisma.stockLot.findMany({ orderBy: [{ topf: "asc" }, { menge: "asc" }] });
    expect(lots.map((l) => [l.topf, l.menge, l.rest, l.ekBrutto, l.herkunft, l.am.toISOString()])).toEqual([
      ["19", 4, 4, null, "stichtag", STICHTAG_AM.toISOString()],
      ["25a", 1, 1, 0, "stichtag", STICHTAG_AM.toISOString()],
      ["25a", 2, 2, 0.3, "stichtag", STICHTAG_AM.toISOString()],
    ]);
    await applyStichtag(db.prisma, new Date("2027-01-02T10:00:00Z"));
    expect(await db.prisma.stockLot.count()).toBe(3);
  }, DB_TEST_TIMEOUT_MS);
});
