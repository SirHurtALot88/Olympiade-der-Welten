import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { normalizeDropboxUrl, parsePurchaseSheet } from "./purchaseSheet";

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
