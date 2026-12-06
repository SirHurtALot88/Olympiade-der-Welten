import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { parseCampaignReport } from "./campaign";
import { applyCampaignReport, previewCampaignReport } from "./campaignApply";
import { loadCampaignImportLog, undoLastCampaignImport } from "./campaignImportLog";

// Jeder Test legt eine eigene SQLite-Datenbank an und befüllt sie Zeile für Zeile: auf dem CI-Runner dauert ein Test bis ~7 s, länger als die 5-s-Vorgabe.
vi.setConfig({ testTimeout: 30_000 });

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const HEAD = "Startdatum;Enddatum;Name der Kampagne;Kampagnen-ID;Startdatum der Kampagne;Enddatum der Kampagne;Status  ;Artikelnr.;Titel;Angebotsformat;Preis (aktueller oder zuletzt angegebener);Verfügbare Stückzahl;Angebotsstart;Angebotsende;Anzeigen-Impressions (über Platzierungen bei eBay);Anzeigen-Klicks insgesamt;Verkauft mit Anzeigen - Gesamtstückzahl;Organisch verkauft - Stückzahl;Anzeigen-Konversionsrate (x);Anzeigen-Verteilung (x);Gesamtumsatz mit Anzeigen;Anzeigengebühren (ohne MwSt.);Rentabilität;Durchschn. Kosten pro Verkauf;Organische Klicks;Organische Impressions";
const rowX = (id: string, status: string, o: { title?: string; price?: string; from?: string; to?: string; org?: number; oclk?: number; oimp?: number; rev?: string; fee?: string } = {}) =>
  `${o.from ?? "04. Sep 2026"};${o.to ?? "02. Dec 2026"};Kampagne für Alle;1;17. Feb 2022;;${status};${id};${o.title ?? `Yu-Gi-Oh! Karte ${id}`};Festpreis;${o.price ?? "5.99 €"};1;24. Feb 2025;24. Dec 2026;100;2;0;${o.org ?? 0};0.00%;0.00%;${o.rev ?? "0.00 €"};${o.fee ?? "0.00 €"};0.00;0.00 €;${o.oclk ?? 3};${o.oimp ?? 50}`;
const filler = (n: number, from = 400000000) => Array.from({ length: n }, (_, i) => rowX(String(from + i), "Aktiv"));
const csv = (rows: string[]) => ["", HEAD, ...rows].join("\n");
async function seed(n: number) {
  for (let i = 0; i < n; i++) await db.prisma.article.create({ data: { nameNormalized: `karte-${i}`, nameRaw: `Karte ${i}`, ebayItemId: String(300000000 + i), createdAt: new Date("2026-06-01T00:00:00Z") } });
}
const allRows = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i));

describe("Zuordnung (T3)", () => {
  it("nutzt die Rückfall-Nummer aus den Verkaufsberichten wie das Sortiment", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "ohne-nr", nameRaw: "Ohne Nummer", createdAt: new Date("2026-06-01T00:00:00Z") } });
    await db.prisma.ebayListingFact.create({
      data: { articleId: a.id, ebayItemId: "555000111", titleRaw: "x", titleNormalized: "x", qtySold: 1, totalRevenueGross: 1, revenueNetShipping: 1, shippingPaidByBuyer: 0, totalSellingCosts: 0, listingFees: 0, optionalFees: 0, salesCommission: 0, adFeesBasic: 0, adFeesPremium: 0, adFeesExpress: 0, adFeesExternal: 0, internationalFees: 0, otherFees: 0, depositFees: 0, feeCredits: 0, shippingLabelCost: 0, revenueAfterCosts: 1, avgSellingPrice: 1, reportFrom: new Date("2026-01-01"), reportTo: new Date("2026-06-01"), importBatchId: "b" },
    });
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv([rowX("555000111", "Aktiv"), ...filler(110)])));
    expect(res.matched).toBe(1);
    expect(await db.prisma.article.findUnique({ where: { id: a.id } })).toMatchObject({ ebayActive: true, trafficViews: 5, ebayItemId: null });
  });
  it("ordnet ein neu eingestelltes aktives Angebot über Set-Code und Pack-Menge zu und blendet den Artikel wieder ein", async () => {
    const einzel = await db.prisma.article.create({ data: { nameNormalized: "tocha-einzel", nameRaw: "Yu-Gi-Oh! TOCH-DE029 Nebelwächter Ultra Rare NM", setCode: "TOCH-DE029", ebayItemId: "111", ebayEndedAt: new Date("2026-11-20T00:00:00Z"), hidden: true } });
    const pack = await db.prisma.article.create({ data: { nameNormalized: "tocha-3x", nameRaw: "3x Yu-Gi-Oh! TOCH-DE029 Nebelwächter Ultra Rare NM", setCode: "TOCH-DE029", ebayItemId: "222", packQty: 3 } });
    const rows = [rowX("999000111", "Aktiv", { title: "Yu-Gi-Oh! TOCH-DE029 Nebelwächter Ultra Rare NM" }), rowX("222", "Aktiv", { title: "3x Yu-Gi-Oh! TOCH-DE029 Nebelwächter Ultra Rare NM" }), rowX("999000222", "Aktiv", { title: "Yu-Gi-Oh! ZZZZ-DE001 Unbekannt" }), ...filler(110)];
    const preview = await previewCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(preview).toMatchObject({ assigned: 1, unmatchedActive: 111, matched: 2 });
    expect(preview.unmatchedTitles).toContain("Yu-Gi-Oh! ZZZZ-DE001 Unbekannt");
    expect((await db.prisma.article.findUnique({ where: { id: einzel.id } }))?.ebayItemId).toBe("111"); // Vorschau schreibt nichts
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(res.assigned).toBe(1);
    expect(await db.prisma.article.findUnique({ where: { id: einzel.id } })).toMatchObject({ ebayItemId: "999000111", ebayActive: true, ebayEndedAt: null, hidden: false });
    expect(await db.prisma.article.findUnique({ where: { id: pack.id } })).toMatchObject({ ebayItemId: "222", ebayActive: true });
  });
  it("ein 3er-Pack-Angebot wird nicht der Einzelkarte zugeordnet, und zwei Angebote für einen Artikel werden nicht geraten", async () => {
    const einzel = await db.prisma.article.create({ data: { nameNormalized: "e1", nameRaw: "Yu-Gi-Oh! ABCD-DE001 Karte Rare NM", setCode: "ABCD-DE001", ebayItemId: "111" } });
    const doppelt = await db.prisma.article.create({ data: { nameNormalized: "e2", nameRaw: "Yu-Gi-Oh! WXYZ-DE002 Karte Rare NM", setCode: "WXYZ-DE002", ebayItemId: "112" } });
    const rows = [rowX("777000111", "Aktiv", { title: "3x Yu-Gi-Oh! ABCD-DE001 Karte Rare NM" }), rowX("777000222", "Aktiv", { title: "Yu-Gi-Oh! WXYZ-DE002 Karte Rare NM" }), rowX("777000333", "Aktiv", { title: "Yu-Gi-Oh! WXYZ-DE002 Karte Rare NM" }), ...filler(110)];
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(res.assigned).toBe(0);
    expect((await db.prisma.article.findUnique({ where: { id: einzel.id } }))?.ebayItemId).toBe("111");
    expect((await db.prisma.article.findUnique({ where: { id: doppelt.id } }))?.ebayItemId).toBe("112");
  });
  it("die Titelliste der nicht zugeordneten Angebote ist auf 50 begrenzt, die Zahl bleibt vollständig", async () => {
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv(filler(120))));
    expect(res.unmatchedActive).toBe(120);
    expect(res.unmatchedTitles).toHaveLength(50);
    expect(res.lists.unmatched).toHaveLength(50);
  });
});

describe("Aktionspreis gegen den VK am Berichtsende (T4)", () => {
  it("eine VK-Erhöhung nach dem Bericht macht aus 4,99 keine Aktion", async () => {
    await seed(120);
    const a = await db.prisma.article.findFirstOrThrow({ where: { nameNormalized: "karte-1" } });
    await db.prisma.article.update({ where: { id: a.id }, data: { currentVk: 5.99 } });
    await db.prisma.priceChange.create({ data: { articleId: a.id, at: new Date("2026-12-03T10:00:00Z"), before: 4.99, after: 5.99 } });
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(allRows(120, (i) => rowX(String(300000000 + i), "Aktiv", { price: "4.99 €" })))));
    expect((await db.prisma.article.findUniqueOrThrow({ where: { id: a.id } })).ebaySalePrice).toBeNull();
  });
  it("war der VK am Berichtsende höher als der heutige, bleibt die Aktion erkannt", async () => {
    await seed(120);
    const a = await db.prisma.article.findFirstOrThrow({ where: { nameNormalized: "karte-2" } });
    await db.prisma.article.update({ where: { id: a.id }, data: { currentVk: 3.5 } });
    await db.prisma.priceChange.create({ data: { articleId: a.id, at: new Date("2026-12-03T10:00:00Z"), before: 5, after: 3.5 } });
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv(allRows(120, (i) => rowX(String(300000000 + i), "Aktiv", { price: "4.00 €" })))));
    expect((await db.prisma.article.findUniqueOrThrow({ where: { id: a.id } })).ebaySalePrice).toBe(4);
    expect(res.sale).toBe(1);
    expect(res.lists.sale[0].detail).toBe("4,00 € statt 5,00 €");
  });
});

describe("Zeitraum, organische Zahlen, Anzeigensatz (T5, T6, T8)", () => {
  it("speichert Berichtsbeginn und organische Zahlen und liefert den gemessenen Anzeigensatz", async () => {
    await seed(120);
    const rows = allRows(120, (i) => rowX(String(300000000 + i), "Aktiv", i === 0 ? { price: "10.00 €", org: 3, oclk: 7, oimp: 700, rev: "20.00 €", fee: "2.00 €" } : {}));
    const res = await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    const a0 = await db.prisma.article.findFirstOrThrow({ where: { nameNormalized: "karte-0" } });
    expect(a0.trafficFrom?.toISOString().slice(0, 10)).toBe("2026-09-04");
    expect(a0).toMatchObject({ organicClicks: 7, organicImpressions: 700, organicSold: 3, trafficViews: 9 });
    expect(res.days).toBe(90);
    // Σ Gebühren 2,00 / (Anzeigenumsatz 20,00 + organisch 3 x 10,00)
    expect(res.measuredAdRate).toBeCloseTo(2 / 50, 4);
  });
});

describe("Vorschau und Rückgängig (T9)", () => {
  it("die Vorschau schreibt nichts, Rückgängig blendet genau die durch den Import ausgeblendeten Artikel wieder ein", async () => {
    await seed(130);
    // Artikel 9 ist von Hand ausgeblendet und steht im Bericht als beendet: er gehört nicht zu den durch den Import ausgeblendeten
    await db.prisma.article.updateMany({ where: { nameNormalized: "karte-9" }, data: { hidden: true } });
    const rows = allRows(120, (i) => rowX(String(300000000 + i), i === 5 || i === 9 ? "Beendet/Entfernt" : "Aktiv"));
    const preview = await previewCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(preview).toMatchObject({ ended: 2, activeRows: 118, days: 90 });
    expect(preview.lists.ended.map((x) => x.itemId).sort()).toEqual(["300000005", "300000009"]);
    expect(await db.prisma.article.count({ where: { hidden: true } })).toBe(1);
    expect((await db.prisma.article.findFirstOrThrow({ where: { nameNormalized: "karte-5" } })).trafficAt).toBeNull();
    expect(await loadCampaignImportLog(db.prisma)).toBeNull();

    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(await db.prisma.article.count({ where: { hidden: true } })).toBe(2);
    const log = await loadCampaignImportLog(db.prisma);
    expect(log?.endedIds).toHaveLength(2);
    expect(log?.hiddenIds).toHaveLength(1);

    expect(await undoLastCampaignImport(db.prisma)).toMatchObject({ unhidden: 1, reset: 2 });
    expect(await db.prisma.article.findFirstOrThrow({ where: { nameNormalized: "karte-5" } })).toMatchObject({ hidden: false, ebayEndedAt: null });
    expect((await db.prisma.article.findFirstOrThrow({ where: { nameNormalized: "karte-9" } })).hidden).toBe(true);
    expect(await undoLastCampaignImport(db.prisma)).toBeNull(); // nur einmal
  });
  it("Rückgängig stellt eine neu zugeordnete Artikelnummer wieder her", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "tocha", nameRaw: "Yu-Gi-Oh! TOCH-DE029 Nebelwächter Ultra Rare NM", setCode: "TOCH-DE029", ebayItemId: "111", ebayEndedAt: new Date("2026-11-20T00:00:00Z"), hidden: true } });
    await applyCampaignReport(db.prisma, parseCampaignReport(csv([rowX("999000111", "Aktiv", { title: "Yu-Gi-Oh! TOCH-DE029 Nebelwächter Ultra Rare NM" }), ...filler(110)])));
    expect(await db.prisma.article.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ ebayItemId: "999000111", hidden: false });
    await undoLastCampaignImport(db.prisma);
    const back = await db.prisma.article.findUniqueOrThrow({ where: { id: a.id } });
    expect(back).toMatchObject({ ebayItemId: "111", hidden: true });
    expect(back.ebayEndedAt?.toISOString().slice(0, 10)).toBe("2026-11-20");
  });
});
