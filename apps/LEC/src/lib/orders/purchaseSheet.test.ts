import { beforeEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { normalizeDropboxUrl, parsePurchaseSheet, resetPurchaseSheetCache, sheetPurchaseForMonth } from "./purchaseSheet";

async function book(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("eBay Verkäufe");
  ws.getRow(4).values = ["Ebay", "Umsatz eBay", "x", "x", "x", "x", "x", "x", "x", "x", "x", null, "Inventar in €", "Inventarwert", "Artikel", "EK eBay etc.", "EK Cardmarket", "EK Briefmarken / Büromaterial"];
  ws.getRow(5).values = ["2026-11", 2425.52, ...Array(14).fill(null), 664.63];
  ws.getRow(6).values = ["2026-12", 193.97, ...Array(14).fill(null), { formula: "10+20.97", result: 30.97 }];
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

describe("Einkauf aus der Verkaufs-Tabelle", () => {
  it("liest „EK Cardmarket“ je Monat, auch aus Formeln", async () => {
    const m = await parsePurchaseSheet(await book());
    expect(m.get("2026-11")).toBeCloseTo(664.63);
    expect(m.get("2026-12")).toBeCloseTo(30.97);
  });
  it("nimmt nur Dropbox-Links und erzwingt den Download", () => {
    expect(normalizeDropboxUrl("https://www.dropbox.com/scl/fi/abc/Datei.xlsx?cloud_editor=excel&dl=0&rlkey=xyz&wdinitialsession=1")).toBe("https://www.dropbox.com/scl/fi/abc/Datei.xlsx?rlkey=xyz&dl=1");
    expect(normalizeDropboxUrl("https://example.com/a.xlsx")).toBeNull();
    expect(normalizeDropboxUrl("kein link")).toBeNull();
  });
});

describe("Abruf hängt nie die Seite auf (07.12.2026)", () => {
  const prisma = { appSetting: { findUnique: async () => ({ key: "purchaseSheet", value: JSON.stringify({ url: "https://www.dropbox.com/scl/fi/abc/D.xlsx?dl=1" }) }) } } as never;
  beforeEach(() => resetPurchaseSheetCache());

  it("hängender Abruf: Seite bekommt nach waitMs null, der Wert kommt beim nächsten Aufruf", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const buf = await book();
    let calls = 0;
    const slow = (async () => {
      calls++;
      await gate;
      return new Response(buf);
    }) as unknown as typeof fetch;
    const t0 = Date.now();
    expect(await sheetPurchaseForMonth(prisma, "2026-11", slow, 50)).toBeNull();
    expect(Date.now() - t0).toBeLessThan(1000);
    // Ein zweiter Aufruf startet keinen zweiten Abruf.
    expect(await sheetPurchaseForMonth(prisma, "2026-11", slow, 10)).toBeNull();
    expect(calls).toBe(1);
    release();
    await new Promise((r) => setTimeout(r, 200));
    expect(await sheetPurchaseForMonth(prisma, "2026-11", slow, 10)).toBeCloseTo(664.63);
    expect(calls).toBe(1);
  });

  it("nach einem Fehler 5 Minuten Pause statt bei jedem Seitenaufruf neu zu laden", async () => {
    let calls = 0;
    const kaputt = (async () => {
      calls++;
      return new Response("nein", { status: 500 });
    }) as unknown as typeof fetch;
    expect(await sheetPurchaseForMonth(prisma, "2026-11", kaputt, 100)).toBeNull();
    expect(await sheetPurchaseForMonth(prisma, "2026-11", kaputt, 100)).toBeNull();
    expect(calls).toBe(1);
  });
});
