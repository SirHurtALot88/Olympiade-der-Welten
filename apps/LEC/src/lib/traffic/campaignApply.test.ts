import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { parseCampaignReport } from "./campaign";
import { applyCampaignReport } from "./campaignApply";
import { applyEndedFromStoredReport } from "./endedApply";
import { getReportKind } from "./reportKind";
import { loadArticleAggregates } from "../dashboard/queries";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const HEAD = "Startdatum;Enddatum;Name der Kampagne;Kampagnen-ID;Startdatum der Kampagne;Enddatum der Kampagne;Status  ;Artikelnr.;Titel;Angebotsformat;Preis (aktueller oder zuletzt angegebener);Verfügbare Stückzahl;Angebotsstart;Angebotsende;Anzeigen-Impressions (über Platzierungen bei eBay);Anzeigen-Klicks insgesamt;Verkauft mit Anzeigen - Gesamtstückzahl;Organisch verkauft - Stückzahl;Anzeigen-Konversionsrate (x);Anzeigen-Verteilung (x);Gesamtumsatz mit Anzeigen;Anzeigengebühren (ohne MwSt.);Rentabilität;Durchschn. Kosten pro Verkauf;Organische Klicks;Organische Impressions";
const row = (id: string, status: string, o: { imp?: number; clk?: number; sold?: number; org?: number; rev?: string; fee?: string; oclk?: number; oimp?: number } = {}) =>
  `04. Sep 2026;02. Dec 2026;Kampagne für Alle;1;17. Feb 2022;;${status};${id};Yu-Gi-Oh! Karte ${id};Festpreis;5.99 €;1;24. Feb 2025;24. Dec 2026;${o.imp ?? 100};${o.clk ?? 2};${o.sold ?? 0};${o.org ?? 0};0.00%;0.00%;${o.rev ?? "0.00 €"};${o.fee ?? "0.00 €"};0.00;0.00 €;${o.oclk ?? 3};${o.oimp ?? 50}`;

async function seed(n: number) {
  for (let i = 0; i < n; i++) await db.prisma.article.create({ data: { nameNormalized: `karte-${i}`, nameRaw: `Karte ${i}`, ebayItemId: String(300000000 + i), createdAt: new Date("2026-06-01T00:00:00Z") } });
}
const csv = (rows: string[]) => ["", HEAD, ...rows].join("\n");

describe("applyCampaignReport", () => {
  it("schreibt Traffic und Anzeigen, erkennt beendete exakt, lässt Fehlende in Ruhe", async () => {
    await seed(130); // Artikel 0 bis 129; im Bericht stehen 0 bis 119 (Packs/andere Spiele 120 bis 129 fehlen)
    const rows = Array.from({ length: 120 }, (_, i) => row(String(300000000 + i), i === 5 ? "Beendet/Entfernt" : "Aktiv", i === 0 ? { imp: 898, clk: 2, sold: 1, org: 1, rev: "4.99 €", fee: "0.50 €", oclk: 4, oimp: 319 } : {}));
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(res).toMatchObject({ total: 120, matched: 120, unmatched: 0, ended: 1, relisted: 0, activeRows: 119 });
    const a0 = await db.prisma.article.findFirst({ where: { nameNormalized: "karte-0" } });
    expect(a0).toMatchObject({ trafficViews: 6, trafficImpressions: 1217, trafficSold: 2, adImpressions: 898, adClicks: 2, adSold: 1, adRevenue: 4.99, adFees: 0.5 });
    expect(a0?.trafficAt?.toISOString().slice(0, 10)).toBe("2026-12-02");
    const a5 = await db.prisma.article.findFirst({ where: { nameNormalized: "karte-5" } });
    expect(a5).toMatchObject({ hidden: true, trafficViews: null, adClicks: null, ebayActive: false });
    expect(a0).toMatchObject({ ebayActive: true });
    expect(a5?.ebayEndedAt).not.toBeNull();
    // Packs/andere Spiele (nicht im Bericht) bleiben unberührt
    const a125 = await db.prisma.article.findFirst({ where: { nameNormalized: "karte-125" } });
    expect(a125).toMatchObject({ hidden: false, ebayEndedAt: null, ebayActive: null });
    expect(await getReportKind(db.prisma)).toBe("kampagne");
    // Die Auswertung des gespeicherten Berichts (Fehlen = beendet) läuft nach einem Kampagnenbericht nicht
    expect(await applyEndedFromStoredReport(db.prisma)).toBeNull();
    expect((await db.prisma.article.findFirst({ where: { nameNormalized: "karte-125" } }))?.hidden).toBe(false);
  });
  it("Aktionspreis: liegt der Preis im Bericht unter dem Normalpreis, wird er als Aktion gespeichert", async () => {
    await seed(120);
    await db.prisma.article.updateMany({ where: { nameNormalized: "karte-1" }, data: { currentVk: 7.99, ebaySalePrice: 1 } });
    await db.prisma.article.updateMany({ where: { nameNormalized: "karte-2" }, data: { currentVk: 5.99, ebaySalePrice: 1 } });
    const rows = Array.from({ length: 120 }, (_, i) => row(String(300000000 + i), "Aktiv"));
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect((await db.prisma.article.findFirst({ where: { nameNormalized: "karte-1" } }))?.ebaySalePrice).toBe(5.99);
    expect((await db.prisma.article.findFirst({ where: { nameNormalized: "karte-2" } }))?.ebaySalePrice).toBeNull();
  });
  it("Angebotsstart aus dem Bericht ist das Einstelldatum (listedDays exakt statt Schätzung über Artikelnummern)", async () => {
    await seed(120);
    const rows = Array.from({ length: 120 }, (_, i) => row(String(300000000 + i), "Aktiv"));
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    const a = await db.prisma.article.findFirst({ where: { nameNormalized: "karte-3" } });
    expect(a?.ebayListedAt?.toISOString().slice(0, 10)).toBe("2025-02-24");
    const { aggregates } = await loadArticleAggregates(db.prisma, { includeHidden: true });
    const agg = aggregates.find((x) => x.articleId === a!.id)!;
    const expected = Math.floor((Date.now() - a!.ebayListedAt!.getTime()) / 86_400_000);
    expect(agg.listedDays).toBe(expected);
  });
  it("ein wieder aktives Angebot verliert die Beendet-Markierung", async () => {
    await seed(120);
    await db.prisma.article.updateMany({ where: { nameNormalized: "karte-7" }, data: { ebayEndedAt: new Date("2026-11-10T00:00:00Z"), hidden: true } });
    const rows = Array.from({ length: 120 }, (_, i) => row(String(300000000 + i), "Aktiv"));
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(res.relisted).toBe(1);
    const a = await db.prisma.article.findFirst({ where: { nameNormalized: "karte-7" } });
    expect(a?.ebayEndedAt).toBeNull();
    expect(a?.hidden).toBe(true); // Einblenden bleibt Handarbeit
  });
  it("ein kleiner Bericht schreibt die Zahlen, erkennt aber nichts als beendet", async () => {
    await seed(20);
    const rows = Array.from({ length: 20 }, (_, i) => row(String(300000000 + i), i === 1 ? "Beendet/Entfernt" : "Aktiv"));
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(res.ended).toBe(0);
    expect(await db.prisma.article.count({ where: { hidden: true } })).toBe(0);
    expect((await db.prisma.article.findFirst({ where: { nameNormalized: "karte-3" } }))?.trafficAt).not.toBeNull();
  });
});

describe("eBay ist die Wahrheit für aktiv", () => {
  it("Billbee führt den Artikel, eBay hat ihn beendet: ebayActive false, Billbee-aktiv bleibt (Nachbestellen, Aufräumen); nicht im Bericht: unbekannt", async () => {
    await seed(120);
    await db.prisma.article.updateMany({ data: { active: true } });
    // Artikel 119 steht NICHT im Bericht (z. B. ein Pack), Artikel 3 ist bei eBay beendet
    const rows = Array.from({ length: 119 }, (_, i) => row(String(300000000 + i), i === 3 ? "Beendet/Entfernt" : "Aktiv"));
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    const { aggregates } = await loadArticleAggregates(db.prisma, { includeHidden: true });
    const byName = new Map(aggregates.map((a) => [a.nameRaw, a]));
    expect(byName.get("Karte 3")?.active).toBe(true);
    expect(byName.get("Karte 3")?.ebayActive).toBe(false);
    expect(byName.get("Karte 3")?.ebayEndedAt).not.toBeNull();
    expect(byName.get("Karte 4")?.active).toBe(true);
    expect(byName.get("Karte 119")?.active).toBe(true);
    expect(byName.get("Karte 119")?.ebayActive).toBeNull();
  });
  it("ein Artikel, der im neuen Bericht fehlt, verliert den alten Stand (unbekannt)", async () => {
    await seed(120);
    await db.prisma.article.updateMany({ where: { nameNormalized: "karte-9" }, data: { ebayActive: true } });
    const rows = Array.from({ length: 119 }, (_, i) => row(String(300000000 + (i >= 9 ? i + 1 : i)), "Aktiv")); // 9 fehlt
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect((await db.prisma.article.findFirst({ where: { nameNormalized: "karte-9" } }))?.ebayActive).toBeNull();
  });
});

