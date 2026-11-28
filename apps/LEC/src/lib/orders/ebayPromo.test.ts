import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadEbayPromo, saveEbayPromo } from "./ebayPromo";
import { DEFAULT_EBAY_PROMO } from "./rating";

describe("eBay-Gebuehrenaktion", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  it("gilt ohne gespeicherten Wert als aktiv (Aktion vom 24.11.), laesst sich aendern und ausschalten", async () => {
    expect(await loadEbayPromo(db.prisma)).toEqual(DEFAULT_EBAY_PROMO);
    await saveEbayPromo(db.prisma, { rate: 0.05, fixedPerOrder: 0.12, until: "2027-03-31" });
    expect(await loadEbayPromo(db.prisma)).toEqual({ rate: 0.05, fixedPerOrder: 0.12, until: "2027-03-31" });
    await saveEbayPromo(db.prisma, null);
    expect(await loadEbayPromo(db.prisma)).toBeNull();
  });
});
