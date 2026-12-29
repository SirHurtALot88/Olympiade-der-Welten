import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadJahreswechselHinweis, loadTaxOrders, steuerTag } from "./load";

describe("Steuertag = Versanddatum (R9)", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });

  it("steuerTag: Lieferdatum vor Bestelldatum, ohne Lieferdatum das Bestelldatum", () => {
    expect(steuerTag("2026-12-30T10:00:00.000Z", "2027-01-02T09:00:00.000Z")).toBe("2027-01-02");
    expect(steuerTag("2026-12-30T10:00:00.000Z", null)).toBe("2026-12-30");
  });

  it("eine Bestellung vom 30.12.2026, versandt am 02.01.2027, zählt zu 2027", async () => {
    await db.prisma.shopOrder.create({ data: { ref: "S1", placedAt: new Date("2026-12-30T10:00:00Z"), shippedAt: new Date("2027-01-02T09:00:00Z"), items: { create: [{ title: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", qty: 1, unitPrice: 5 }] } } });
    await db.prisma.shopOrder.create({ data: { ref: "S2", placedAt: new Date("2026-12-30T11:00:00Z"), shippedAt: new Date("2026-12-31T09:00:00Z"), items: { create: [{ title: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", qty: 1, unitPrice: 5 }] } } });
    const dez = await loadTaxOrders(db.prisma, "2026-12-01", "2026-12-31");
    const jan = await loadTaxOrders(db.prisma, "2027-01-01", "2027-01-31");
    expect(dez).toHaveLength(1);
    expect(jan).toHaveLength(1);
    expect(jan[0].day).toBe("2027-01-02");
  });

  it("Hinweis Jahreswechsel zählt nur noch nicht versendete Dezember-Bestellungen", async () => {
    const pos = { create: [{ title: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", qty: 1, unitPrice: 5 }] };
    await db.prisma.shopOrder.create({ data: { ref: "H1", placedAt: new Date("2026-12-30T10:00:00Z"), shippedAt: null, items: pos } }); // wartet: zählt
    await db.prisma.shopOrder.create({ data: { ref: "H2", placedAt: new Date("2026-12-30T11:00:00Z"), shippedAt: new Date("2026-12-31T09:00:00Z"), items: pos } }); // im Dezember versendet: zählt nicht
    await db.prisma.shopOrder.create({ data: { ref: "H3", placedAt: new Date("2026-12-30T12:00:00Z"), shippedAt: new Date("2027-01-02T09:00:00Z"), items: pos } }); // Januar: 2027, nicht im Hinweis
    expect((await loadJahreswechselHinweis(db.prisma)).orders).toBe(1);
  });
});
