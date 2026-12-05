import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { DEFAULT_AD_RATE, loadAdRate, loadEbayPromo, loadOrderShipping, saveAdRate, saveEbayPromo, saveOrderShipping } from "./ebayPromo";
import { DEFAULT_EBAY_PROMO } from "./rating";

describe("eBay-Gebuehrenaktion", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  it("gilt ohne gespeicherten Wert als aktiv (Aktion vom 24.11., Ende 31.3.2027), laesst sich aendern und ausschalten", async () => {
    expect(await loadEbayPromo(db.prisma)).toEqual(DEFAULT_EBAY_PROMO);
    await saveEbayPromo(db.prisma, { rate: 0.05, fixedPerOrder: 0.12, until: "2027-03-31" });
    expect(await loadEbayPromo(db.prisma)).toEqual({ rate: 0.05, fixedPerOrder: 0.12, until: "2027-03-31" });
    await saveEbayPromo(db.prisma, null);
    expect(await loadEbayPromo(db.prisma)).toBeNull();
  });
  it("Anzeigen-Satz: Standard 9,2 % (9,96 % x 92 % Anzeigen-Anteil), speicherbar", async () => {
    expect(await loadAdRate(db.prisma)).toBe(DEFAULT_AD_RATE);
    expect(DEFAULT_AD_RATE).toBe(0.092);
    await saveAdRate(db.prisma, 0.06);
    expect(await loadAdRate(db.prisma)).toBe(0.06);
  });
  it("Porto: Inland 0,95 bzw. ab 30 € 1,10 + 2,35 (99 %), Ausland 1,80 + 3,50; speicherbar", async () => {
    const d = await loadOrderShipping(db.prisma);
    expect(d).toEqual({ domesticLetter: 0.95, domesticLetterHigh: 1.1, domesticHighShare: 0.15, domesticRegisteredFrom: 30, domesticStamp: 1.1, domesticRegistered: 2.35, domesticRegisteredShare: 0.99, foreignLetter: 1.8, foreignTracking: 3.5, foreignBuyerPays: 6.99, foreignUntrackedBelow: 20 });
    await saveOrderShipping(db.prisma, { ...d, domesticStamp: 1.25 });
    expect((await loadOrderShipping(db.prisma)).domesticStamp).toBe(1.25);
  });
});
