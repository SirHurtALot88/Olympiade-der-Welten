import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { parseCampaignReport } from "../traffic/campaign";
import { applyCampaignReport } from "../traffic/campaignApply";
import { undoLastCampaignImport } from "../traffic/campaignImportLog";
import { endExperiment, listExperiments, startHonesty } from "../experiments/store";
import { loadAdsPage } from "./load";
import { applyProposals, currentRate, loadRateHistory, setHandRate, undoLastProposalBatch } from "./rates";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const HEAD = "Startdatum;Enddatum;Name der Kampagne;Kampagnen-ID;Startdatum der Kampagne;Enddatum der Kampagne;Status  ;Artikelnr.;Titel;Angebotsformat;Preis (aktueller oder zuletzt angegebener);Verfügbare Stückzahl;Angebotsstart;Angebotsende;Anzeigen-Impressions (über Platzierungen bei eBay);Anzeigen-Klicks insgesamt;Verkauft mit Anzeigen - Gesamtstückzahl;Organisch verkauft - Stückzahl;Anzeigen-Konversionsrate (x);Anzeigen-Verteilung (x);Gesamtumsatz mit Anzeigen;Anzeigengebühren (ohne MwSt.);Rentabilität;Durchschn. Kosten pro Verkauf;Organische Klicks;Organische Impressions";
const row = (id: string, from: string, to: string, o: { imp?: number; sold?: number; org?: number; rev?: string; fee?: string } = {}) =>
  `${from};${to};Kampagne für Alle;1;17. Feb 2022;;Aktiv;${id};Yu-Gi-Oh! Karte ${id};Festpreis;5.99 €;3;24. Feb 2025;24. Dec 2027;${o.imp ?? 100};2;${o.sold ?? 0};${o.org ?? 0};0.00%;0.00%;${o.rev ?? "0.00 €"};${o.fee ?? "0.00 €"};0.00;0.00 €;3;50`;
const csv = (rows: string[]) => ["", HEAD, ...rows].join("\n");

async function seed(n: number) {
  for (let i = 0; i < n; i++) await db.prisma.article.create({ data: { nameNormalized: `karte-${i}`, nameRaw: `Karte ${i}`, ebayItemId: String(300000000 + i), stock: 3, currentVk: 5.99, currentEk: 1, ebayActive: true, createdAt: new Date("2026-06-01T00:00:00Z") } });
}

describe("Schnappschuss je Bericht", () => {
  it("speichert den Bericht, ersetzt gleichen Zeitraum und entfernt ihn bei der Rücknahme", async () => {
    await seed(110);
    const rows = Array.from({ length: 105 }, (_, i) => row(String(300000000 + i), "04. Sep 2026", "02. Dec 2026", i === 0 ? { sold: 2, org: 1, rev: "10.00 €", fee: "1.00 €" } : {}));
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    const reports = await db.prisma.adReport.findMany({ include: { rows: true } });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ adSold: 2, organicSold: 1, adRevenue: 10, adFees: 1, roas: 10 });
    expect(reports[0].rows).toHaveLength(105);
    const first = reports[0].rows.find((r) => r.itemId === "300000000");
    expect(first?.articleId).not.toBeNull();
    // gleicher Zeitraum erneut: ersetzt
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    expect(await db.prisma.adReport.count()).toBe(1);
    expect(await db.prisma.adReportRow.count()).toBe(105);
    // anderer Zeitraum: zweiter Schnappschuss; Rücknahme entfernt den letzten
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows.map((r) => r.replace("04. Sep 2026;02. Dec 2026", "03. Oct 2026;02. Jan 2027")))));
    expect(await db.prisma.adReport.count()).toBe(2);
    await undoLastCampaignImport(db.prisma);
    expect(await db.prisma.adReport.count()).toBe(1);
  });
});

describe("Satz je Angebot", () => {
  it("Startsatz 9 %, Übernahme als Charge, Zurücknehmen, Satz von Hand im Rahmen", async () => {
    await seed(2);
    const [a, b] = await db.prisma.article.findMany({ orderBy: { nameNormalized: "asc" } });
    expect(currentRate((await loadRateHistory(db.prisma)).get(a.id)).rate).toBe(9);
    const now = new Date("2027-03-01T10:00:00Z");
    const res = await applyProposals(db.prisma, [{ articleId: a.id, newRate: 8, reason: "Sweetspot suchen" }, { articleId: b.id, newRate: 17.34, reason: "zu hoch" }], now);
    expect(res.count).toBe(2);
    const h = await loadRateHistory(db.prisma);
    expect(h.get(a.id)).toMatchObject([{ rate: 8, prevRate: 9, source: "regel" }]);
    // Regel-Sätze gehen seit 31.12.2026 bis 20 % (über 365 Tage ohne Verkauf); darüber wird geklemmt.
    expect(h.get(b.id)?.[0].rate).toBe(17.3);
    await setHandRate(db.prisma, a.id, 4.26, new Date("2027-03-02T10:00:00Z"));
    expect(currentRate((await loadRateHistory(db.prisma)).get(a.id))).toMatchObject({ rate: 4.3 });
    const undone = await undoLastProposalBatch(db.prisma);
    expect(undone?.count).toBe(2);
    // von Hand gesetzte Sätze bleiben, die Regel-Einträge sind weg
    const after = await loadRateHistory(db.prisma);
    expect(after.get(a.id)).toMatchObject([{ rate: 4.3, source: "hand", prevRate: 8 }]);
    expect(after.get(b.id)).toBeUndefined();
  });
});

describe("Seite laden", () => {
  it("rechnet Vorschlag und Obergrenze je aktivem Angebot, ROAS-Verlauf liegt vor", async () => {
    await seed(110);
    // Karte 0 läuft gut (4 Verkäufe in 90 Tagen), alle anderen ohne Verkauf
    const rows = Array.from({ length: 105 }, (_, i) => row(String(300000000 + i), "04. Sep 2026", "02. Dec 2026", i === 0 ? { sold: 3, org: 3, rev: "17.97 €", fee: "1.62 €" } : { imp: 10 }));
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(rows)));
    const page = await loadAdsPage(db.prisma, new Date("2026-12-05T10:00:00Z"));
    expect(page.hasReports).toBe(true);
    expect(page.reports).toHaveLength(1);
    expect(page.rows.length).toBe(105);
    const r0 = page.rows.find((r) => r.itemId === "300000000");
    expect(r0).toMatchObject({ rate: 9, rateSource: "start", sold: 6 });
    expect(r0?.cap).toBeLessThanOrEqual(15);
    // Gesamttempo der Anzeigenverkäufe liegt weit unter 7,4: die Bremse hält -1, außer wegen der Obergrenze
    expect(page.rows.filter((r) => r.action === "-1").every((r) => r.reason.includes("frisst"))).toBe(true);
  });
});

describe("Ehrlichkeitsprobe", () => {
  it("startet mit Los, setzt Gruppe A auf 2 %, sperrt die Schritt-Regel und gibt A am Ende zurück", async () => {
    await seed(30);
    const arts = await db.prisma.article.findMany({ orderBy: { nameNormalized: "asc" } });
    const now = new Date("2027-02-02T10:00:00Z");
    for (const [i, a] of arts.entries()) await db.prisma.sale.create({ data: { articleId: a.id, soldAt: new Date("2027-01-10T10:00:00Z"), qty: 30 - i, unitPrice: 5.99, source: "t" } });
    const e = await startHonesty(db.prisma, now);
    expect(e.groupA.length + e.groupB.length).toBe(30);
    expect(e.groupA.filter((x) => e.groupB.includes(x))).toEqual([]);
    const h = await loadRateHistory(db.prisma);
    for (const id of e.groupA) expect(h.get(id)?.at(-1)).toMatchObject({ rate: 2, source: "test", prevRate: 9 });
    for (const id of e.groupB) expect(h.get(id)).toBeUndefined();
    await expect(startHonesty(db.prisma, now)).rejects.toThrow("läuft schon");
    // die Schritt-Regel lässt Testangebote in Ruhe
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(Array.from({ length: 105 }, (_, i) => row(String(300000000 + i), "04. Sep 2026", "02. Dec 2026", { imp: 5 })))), now);
    const page = await loadAdsPage(db.prisma, new Date("2027-03-20T10:00:00Z"));
    expect(page.rows.filter((r) => r.reason === "Test läuft, Satz bleibt")).toHaveLength(30);
    // Ende
    const done = await endExperiment(db.prisma, e.id, new Date("2027-03-02T10:00:00Z"));
    expect(done.status).toBe("beendet");
    expect(done.result?.during.a.articles).toBe(e.groupA.length);
    const after = await loadRateHistory(db.prisma);
    for (const id of e.groupA) expect(after.get(id)?.at(-1)).toMatchObject({ rate: 9, source: "test" });
    expect((await listExperiments(db.prisma)).every((x) => x.status === "beendet")).toBe(true);
  });
});

describe("Sichtbarkeitstest Anzeigensatz", () => {
  it("nimmt die schwächsten 25 %, setzt 17,5/20 % ohne Klemme auf 15 %, friert alle Gruppen ein und stellt am Ende zurück", async () => {
    await seed(160);
    const now = new Date("2026-12-16T10:00:00Z");
    await applyCampaignReport(db.prisma, parseCampaignReport(csv(Array.from({ length: 160 }, (_, i) => row(String(300000000 + i), "17. Sep 2026", "15. Dec 2026", { imp: 100 + i * 10, sold: i % 5 === 0 ? 2 : 0 })))), now);
    const { startSichtbarkeit, beendeSichtbarkeit, ladeSichtKandidaten } = await import("../experiments/sichtbarkeitStore");
    const kand = await ladeSichtKandidaten(db.prisma, now);
    expect(kand.length).toBe(160);
    const s = await startSichtbarkeit(db.prisma, now);
    const ids = [...s.params.arme.vergleich, ...s.params.arme["17.5"], ...s.params.arme["20"]];
    expect(ids).toHaveLength(40);
    const h = await loadRateHistory(db.prisma);
    for (const id of s.params.arme["20"]) expect(h.get(id)?.at(-1)).toMatchObject({ rate: 20, source: "test" });
    for (const id of s.params.arme["17.5"]) expect(h.get(id)?.at(-1)).toMatchObject({ rate: 17.5, source: "test" });
    for (const id of s.params.arme.vergleich) expect(h.get(id)).toBeUndefined();
    const page = await loadAdsPage(db.prisma, new Date("2026-12-21T10:00:00Z"));
    expect(page.rows.filter((r) => ids.includes(r.articleId)).every((r) => r.newRate === r.rate)).toBe(true);
    await expect(startSichtbarkeit(db.prisma, now)).rejects.toThrow("läuft schon");
    const zurueck = await beendeSichtbarkeit(db.prisma, s.id, true, new Date("2027-01-19T10:00:00Z"));
    expect(zurueck).toHaveLength(Object.keys(s.params.testRates).length);
    const after = await loadRateHistory(db.prisma);
    for (const id of zurueck) expect(after.get(id)?.at(-1)).toMatchObject({ rate: 9, source: "test" });
  });
});

describe("Renner-Spartest", () => {
  it("nimmt die Renner, setzt A 3 Punkte günstiger (mindestens 4 %), friert beide Gruppen ein und stellt am Ende zurück", async () => {
    await seed(80);
    const arts = await db.prisma.article.findMany({ orderBy: { nameNormalized: "asc" } });
    const now = new Date("2026-12-15T22:30:00Z");
    for (const [i, a] of arts.entries()) await db.prisma.sale.create({ data: { articleId: a.id, soldAt: new Date("2026-12-01T10:00:00Z"), qty: 80 - i, unitPrice: 5.99, source: "t" } });
    const { startSpartest, spartestAutostart } = await import("../experiments/spartest");
    await spartestAutostart(db.prisma, new Date("2026-12-18T10:00:00Z"));
    expect(await db.prisma.experiment.count()).toBe(0);
    const s = await startSpartest(db.prisma, now);
    expect(s.a.length + s.b.length).toBe(60);
    const h = await loadRateHistory(db.prisma);
    for (const id of s.a) expect(h.get(id)?.at(-1)).toMatchObject({ rate: 6, source: "test" });
    for (const id of s.b) expect(h.get(id)).toBeUndefined();
    await expect(startSpartest(db.prisma, now)).rejects.toThrow("läuft schon");
    const e = (await listExperiments(db.prisma, "spartest"))[0];
    const done = await endExperiment(db.prisma, e.id, new Date("2026-12-22T22:30:00Z"));
    expect(done.status).toBe("beendet");
    const after = await loadRateHistory(db.prisma);
    for (const id of s.a) expect(after.get(id)?.at(-1)).toMatchObject({ rate: 9 });
  });
});
