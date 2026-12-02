import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadArticleAggregates } from "./queries";
import { buildSortimentRow } from "./viewModel";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

async function rowOf(id: string) {
  const { aggregates, costSettings } = await loadArticleAggregates(db.prisma);
  return buildSortimentRow(aggregates.find((x) => x.articleId === id)!, "beobachten", costSettings, null);
}
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

describe("Aktionspreis in der Zeile (T4)", () => {
  it("zeigt die Aktion mit Stand, solange der Aktionspreis unter dem VK liegt", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "a", nameRaw: "A", active: true, currentVk: 8, ebayActive: true, ebaySalePrice: 6.8, trafficAt: new Date("2026-12-02T12:00:00Z") } });
    const r = await rowOf(a.id);
    expect(r.salePrice).toBe(6.8);
    expect(r.salePriceAt).toBe("2026-12-02");
  });
  it("senkt Chris den VK danach auf oder unter den Aktionspreis, ist es keine Aktion mehr (keine negative Prozentzahl)", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "b", nameRaw: "B", active: true, currentVk: 3.5, ebayActive: true, ebaySalePrice: 4 } });
    expect((await rowOf(a.id)).salePrice).toBeNull();
    await db.prisma.article.update({ where: { id: a.id }, data: { currentVk: 4 } });
    expect((await rowOf(a.id)).salePrice).toBeNull();
  });
});

describe("Traffic über den Berichtszeitraum (T5)", () => {
  it("28-Tage-Bericht: Länge, Texte und eigene Verkäufe nur seit Berichtsbeginn (nicht 90 Tage)", async () => {
    const a = await db.prisma.article.create({
      data: { nameNormalized: "c", nameRaw: "C", active: true, currentVk: 5, stock: 3, ebayActive: true, trafficViews: 40, trafficImpressions: 4000, trafficSold: 0, trafficAt: daysAgo(1), trafficFrom: daysAgo(28), createdAt: daysAgo(400) },
    });
    // Ein Verkauf vor 60 Tagen (außerhalb des Berichts), keiner im Zeitraum
    await db.prisma.sale.create({ data: { articleId: a.id, soldAt: daysAgo(60), qty: 3, unitPrice: 5, source: "billbee" } });
    const r = await rowOf(a.id);
    expect(r.traffic).toMatchObject({ days: 28, sold: 0, kind: "angesehen" });
    expect(r.traffic!.text).toContain("28 Tagen");
    expect(r.traffic!.conv).toBe(0);
    // Ein Verkauf im Zeitraum zählt, auch nach dem Berichtstag
    await db.prisma.sale.create({ data: { articleId: a.id, soldAt: daysAgo(0), qty: 2, unitPrice: 5, source: "billbee" } });
    expect((await rowOf(a.id)).traffic).toMatchObject({ sold: 2, kind: "laeuft" });
  });
  it("ohne gespeicherten Beginn (älterer Bericht) bleibt es bei 90 Tagen und dem 90-Tage-Fenster", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "d", nameRaw: "D", active: true, currentVk: 5, stock: 1, trafficViews: 10, trafficImpressions: 100, trafficSold: 0, trafficAt: daysAgo(1), createdAt: daysAgo(400) } });
    await db.prisma.saleWindow.create({ data: { articleId: a.id, window: "90", windowFrom: daysAgo(90), windowTo: daysAgo(0), qty: 1, revenue: 5, ek: 2, margeBillbee: 3, dbI: 3, dbII: 2, avgPrice: 5 } });
    const r = await rowOf(a.id);
    expect(r.traffic).toMatchObject({ days: 90, sold: 1 });
  });
});

describe("Organische Klickrate und Anzeigen (T6, T8)", () => {
  it("die Zeile trägt die organische Klickrate und die organisch verkauften Stück aus dem Bericht", async () => {
    const a = await db.prisma.article.create({
      data: { nameNormalized: "e", nameRaw: "E", active: true, currentVk: 5, ebayActive: true, trafficViews: 12, trafficImpressions: 1200, trafficSold: 4, trafficAt: daysAgo(1), trafficFrom: daysAgo(90), organicClicks: 4, organicImpressions: 400, organicSold: 3, adImpressions: 800, adClicks: 8, adSold: 1, adRevenue: 5, adFees: 0.5 },
    });
    const r = await rowOf(a.id);
    expect(r.traffic!.ctr).toBe(1); // Gesamtwert in der Zelle
    expect(r.traffic!.orgCtr).toBe(1);
    expect(r.traffic!.ads!.organicSold).toBe(3);
  });
});
