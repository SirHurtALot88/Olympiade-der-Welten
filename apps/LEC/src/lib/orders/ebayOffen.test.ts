import { describe, expect, it, beforeEach } from "vitest";
import { wirksamerBillbeeStand, ziehBestandWennBillbeeNochNichtGebucht } from "./ebayOffen";
import { createTestDb } from "../pipeline/testDb";
import { normalizeArticleName } from "../parsing/name";

const NAME = "Yu-Gi-Oh! ABCD-DE001 Alpha Rare NM";

describe("wirksamerBillbeeStand (Abzug in LEC, Billbee noch nicht gebucht)", () => {
  beforeEach(() => {
    globalThis.__lecBestandAbgezogen = undefined;
  });

  async function abgezogen(stock: number, qty: number) {
    const db = await createTestDb();
    const a = await db.prisma.article.create({ data: { nameNormalized: normalizeArticleName(NAME).normalized, nameRaw: NAME, stock, packQty: 1, isCard: true, active: true } });
    await ziehBestandWennBillbeeNochNichtGebucht(db.prisma, a.id, stock, qty);
    await db.cleanup();
    return a.id;
  }

  it("Billbee zeigt noch den alten Stand: LEC bleibt bei seinem Stand (kein Scheinzugang)", async () => {
    const id = await abgezogen(8, 2);
    expect(wirksamerBillbeeStand(id, 8, 6)).toBe(6);
  });

  it("Billbee hat gebucht: Billbee gilt und der Hinweis erlischt", async () => {
    const id = await abgezogen(8, 2);
    expect(wirksamerBillbeeStand(id, 6, 6)).toBe(6);
    expect(wirksamerBillbeeStand(id, 9, 6)).toBe(9);
  });

  it("Ware kam vor der Billbee-Abbuchung dazu (8 + 5 = 13): Zugang zählt mit 5 Stück, nicht mit 7", async () => {
    const id = await abgezogen(8, 2);
    expect(wirksamerBillbeeStand(id, 13, 6)).toBe(11);
  });

  it("Ware kam nach der Billbee-Abbuchung dazu (6 + 5 = 11): Zugang zählt mit 5 Stück", async () => {
    const id = await abgezogen(8, 2);
    expect(wirksamerBillbeeStand(id, 6, 6)).toBe(6);
    expect(wirksamerBillbeeStand(id, 11, 6)).toBe(11);
  });

  it("ohne Abzug gilt Billbee", () => {
    expect(wirksamerBillbeeStand("x", 8, 6)).toBe(8);
  });
});
