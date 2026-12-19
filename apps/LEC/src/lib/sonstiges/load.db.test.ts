import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { ladeSonstiges } from "./load";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const jetzt = new Date("2026-12-19T12:00:00Z");

describe("Sonstige Artikel laden", () => {
  it("nimmt nur aktive Nicht-Yu-Gi-Oh-Artikel und rechnet die Flaute", async () => {
    const basis = { stock: 4, active: true, ebayActive: true, ebayPrice: 5.99, currentEk: 1 };
    await db.prisma.article.create({ data: { nameNormalized: "charm", nameRaw: "Charm Anhänger", isCard: false, ebayItemId: "111111111111", ebayListedAt: new Date("2026-06-01T00:00:00Z"), ...basis } });
    await db.prisma.article.create({ data: { nameNormalized: "karte", nameRaw: "Yu-Gi-Oh! ABCD-DE001", isCard: true, ...basis } });
    await db.prisma.article.create({ data: { nameNormalized: "alt", nameRaw: "Alter Charm", isCard: false, ...basis, ebayActive: false } });
    const z = await ladeSonstiges(db.prisma, jetzt, new Map([["111111111111", 9]]));
    expect(z).toHaveLength(1);
    expect(z[0]).toMatchObject({ name: "Charm Anhänger", bezug: "Einstellen", satz: 9, satzQuelle: "eBay", preisAktion: "senken", neuerPreis: 4.99 });
    expect(z[0].tageOhneVerkauf).toBeGreaterThan(150);
  });
});
