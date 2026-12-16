import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { saveAdRate } from "../orders/ebayPromo";
import { loadArtikelVerlauf, loadVergleichSeite, vergleichZeile } from "./vergleichLoad";

describe("Anzeigen-Vergleich mit Datenbank", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  async function week(start: string, row: { articleId: string; itemId: string; rate: number; revenue: number; fees: number; price?: number; impressions?: number }) {
    const w = await db.prisma.adWeek.create({
      data: { weekStart: new Date(`${start}T12:00:00Z`), weekEnd: new Date(`${start}T12:00:00Z`), offers: 1, adImpressions: row.impressions ?? 100, adClicks: 4, adSold: 2, organicSold: 1, organicImpressions: 50, adRevenue: row.revenue, adFees: row.fees },
    });
    await db.prisma.adWeekRow.create({
      data: { weekId: w.id, itemId: row.itemId, articleId: row.articleId, title: "Karte A", price: row.price ?? 5, adImpressions: row.impressions ?? 100, adClicks: 4, adSold: 2, organicSold: 1, organicImpressions: 50, adRevenue: row.revenue, adFees: row.fees, rate: row.rate },
    });
  }

  async function seed() {
    const a = await db.prisma.article.create({ data: { nameNormalized: "karte-a", nameRaw: "Karte A", ebayItemId: "1", stock: 2, currentVk: 5, ebayActive: true } });
    await saveAdRate(db.prisma, 0.094);
    // Start 9 %, LEC senkt am 10.12. auf 7 %
    await db.prisma.adRate.create({ data: { articleId: a.id, rate: 9, since: new Date("2026-11-01T10:00:00Z"), source: "start" } });
    await db.prisma.adRate.create({ data: { articleId: a.id, rate: 7, since: new Date("2026-12-10T10:00:00Z"), prevRate: 9, source: "regel", batch: "b" } });
    await week("2026-11-30", { articleId: a.id, itemId: "1", rate: 9, revenue: 100, fees: 9 });
    await week("2026-12-07", { articleId: a.id, itemId: "1", rate: 7, revenue: 100, fees: 7 });
    return a;
  }

  it("Seite: Summen je Woche, seit Start, je Artikel, Bänder", async () => {
    const a = await seed();
    const v = await loadVergleichSeite(db.prisma);
    expect(v.kalkSatz).toBe(9.4);
    expect(v.wochen["2026-11-30"]).toEqual({ kalk: -0.4, vorher: 0 });
    expect(v.wochen["2026-12-07"]).toEqual({ kalk: -2.4, vorher: -2 });
    expect(v.gesamt).toEqual({ kalk: -2.8, vorher: -2 });
    expect(v.artikel).toHaveLength(1);
    expect(v.artikel[0]).toMatchObject({ articleId: a.id, name: "Karte A", wochen: 2, vorherSatz: 9, geaendert: true, kalk: -2.8, vorher: -2 });
    expect(v.baender.alle.find((b) => b.band.id === "6-8")?.angebotWochen).toBe(1);
    expect(v.baender.alle.find((b) => b.band.id === "8-10")?.angebotWochen).toBe(1);
    expect(v.baender["3-6"].find((b) => b.band.id === "6-8")?.angebotWochen).toBe(1);
    expect(v.baender.u3.every((b) => b.angebotWochen === 0)).toBe(true);
  });

  it("Artikel-Verlauf: neueste Woche zuerst, Δ je Woche; unbekannter Artikel null", async () => {
    const a = await seed();
    const l = await loadArtikelVerlauf(db.prisma, a.id);
    expect(l?.wochen.map((w) => w.key)).toEqual(["2026-12-07", "2026-11-30"]);
    // Satz = Wochenmittel: 83 von 168 Stunden mit 9 %, 85 mit 7 % (Änderung Do 10.12. 11:00 Berliner Zeit)
    expect(l?.wochen[0]).toMatchObject({ rate: 8, deltaKalk: -2.4, deltaVorher: -2 });
    expect(l?.wochen[1].rate).toBe(9);
    expect(l?.wochen[0].tatsaechlich).toBeCloseTo(7);
    expect(l?.summe).toEqual({ kalk: -2.8, vorher: -2 });
    expect(l?.vorherSatz).toBe(9);
    expect(await loadArtikelVerlauf(db.prisma, "gibt-es-nicht")).toBeNull();
  });

  it("ohne LEC-Änderung gilt die erste Woche als Satz vorher; Berichtszeile", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "karte-b", nameRaw: "Karte B", ebayItemId: "2", stock: 1, currentVk: 5, ebayActive: true } });
    expect(await vergleichZeile(db.prisma)).toBeNull();
    await week("2026-11-30", { articleId: a.id, itemId: "2", rate: 10, revenue: 100, fees: 10 });
    await week("2026-12-07", { articleId: a.id, itemId: "2", rate: 12, revenue: 100, fees: 12 });
    const v = await loadVergleichSeite(db.prisma);
    expect(v.artikel[0]).toMatchObject({ vorherSatz: 10, geaendert: false });
    expect(v.gesamt.vorher).toBe(2);
    expect(await vergleichZeile(db.prisma)).toMatch(/^Seit Start: Mehrkosten\/Ersparnis gegen Kalk-Satz 9,2 %: \+\d/);
  });
});
