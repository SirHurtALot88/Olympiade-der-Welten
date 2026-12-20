import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { ABGLEICH_KEY } from "../ebay/angeboteAbgleich";
import { ladeSonstiges } from "./load";
import { istPrivatTitel } from "./regel";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

const jetzt = new Date("2026-12-19T12:00:00Z");

describe("Sonstige Artikel laden", () => {
  it("erkennt Privatverkäufe am Titel", () => {
    expect(istPrivatTitel("Soundcore Space One Kopfhörer")).toBe(true);
    expect(istPrivatTitel("Pokémon Karte Glurak")).toBe(false);
    expect(istPrivatTitel("Yu-Gi-Oh! ABCD-DE001 Karte")).toBe(false);
    expect(istPrivatTitel("Magic: The Gathering Booster")).toBe(false);
  });

  it("nimmt nur bei eBay aktive Nicht-Karten, auch ohne Artikel, und ignoriert Billbee-Bestand", async () => {
    const basis = { stock: 4, active: true, ebayPrice: 5.99, currentEk: 1 };
    await db.prisma.article.create({ data: { nameNormalized: "charm", nameRaw: "Thomas Sabo Charm", isCard: false, ebayActive: true, ebayItemId: "111111111111", ebayListedAt: new Date("2026-06-01T00:00:00Z"), ...basis } });
    await db.prisma.article.create({ data: { nameNormalized: "karte", nameRaw: "Yu-Gi-Oh! ABCD-DE001", isCard: true, ebayActive: true, ebayItemId: "222222222222", ...basis } });
    await db.prisma.article.create({ data: { nameNormalized: "alt", nameRaw: "Alter Charm", isCard: false, ebayActive: false, ebayItemId: "333333333333", ...basis } });
    await db.prisma.article.create({ data: { nameNormalized: "bb", nameRaw: "Nur Billbee", isCard: false, ebayActive: null, ...basis } });
    const stand = { ohneArtikel: [{ itemId: "444444444444", title: "Galaxy Watch6", price: 99, quantity: 1, startTime: "2026-12-01T00:00:00Z" }, { itemId: "555555555555", title: "Yu-Gi-Oh! XYZ-DE001", price: 5, quantity: 1 }] };
    await db.prisma.appSetting.create({ data: { key: ABGLEICH_KEY, value: JSON.stringify(stand) } });
    const z = await ladeSonstiges(db.prisma, jetzt, new Map([["111111111111", 9]]));
    expect(z.map((x) => x.itemId).sort()).toEqual(["111111111111", "444444444444"]);
    const charm = z.find((x) => x.itemId === "111111111111")!;
    expect(charm).toMatchObject({ bezug: "Einstellen", satz: 9, satzQuelle: "eBay", preisAktion: "senken", neuerPreis: 4.99 });
    const watch = z.find((x) => x.itemId === "444444444444")!;
    expect(watch.articleId).toBeNull();
    expect(watch.tageOhneVerkauf).toBe(18);
  });
});
