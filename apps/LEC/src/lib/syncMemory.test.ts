import { describe, expect, it } from "vitest";
import { imageRunDetail, marketRunDetail, mergeRun } from "./syncMemory";

describe("syncMemory", () => {
  it("Kurzsatz eBay-Shop mit Beendet-Erkennung", () => {
    expect(imageRunDetail({ listings: 1670, priced: 1650, ended: 12, endedHidden: 12, emptyPages: [] })).toBe("1670 Angebote im Shop, 1650 mit Preis, 12 als beendet erkannt (12 ausgeblendet)");
  });
  it("Kurzsatz nennt die Drosselung durch eBay", () => {
    expect(imageRunDetail({ listings: 900, priced: 900, ended: 0, endedHidden: 0, emptyPages: [5, 9] })).toContain("2 Seiten leer (eBay drosselt: Beendet-Erkennung ausgesetzt)");
  });
  it("Kurzsatz Cardmarket", () => {
    expect(marketRunDetail({ articles: 2100, priceGuideDate: "2026-12-02T00:00:00Z" })).toBe("2100 Artikel, Preisliste vom 2026-12-02");
  });
  it("zeigt nach einem Neustart den gemerkten Lauf, sonst den dieses Prozesses", () => {
    const p = { finishedAt: "2026-12-02T08:00:00Z", error: "gesperrt", detail: null };
    expect(mergeRun({ lastFinishedAt: null, lastError: null }, p)).toEqual({ lastFinishedAt: p.finishedAt, lastError: "gesperrt", lastDetail: null });
    expect(mergeRun({ lastFinishedAt: "2026-12-02T09:00:00Z", lastError: null, lastDetail: "x" }, p).lastFinishedAt).toBe("2026-12-02T09:00:00Z");
    expect(mergeRun({ lastFinishedAt: null, lastError: null }, null)).toEqual({ lastFinishedAt: null, lastError: null, lastDetail: null });
  });
});
