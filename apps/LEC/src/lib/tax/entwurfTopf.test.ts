import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { applyStichtag, loadStichtagPlan } from "./lotsDb";
import { abgleichLose } from "./lotsSync";
import { mitEntwurfTopf } from "./entwurfTopf";

const DB_TEST_TIMEOUT_MS = 30_000;
const entwurf = (titel: string, ebayItemId: string, steuersatz = "19") => ({ status: "gesendet", code: "X", name: "X", titel, preis: 4.99, steuersatz, ebayItemId });

describe("Topf aus „Karten einstellen“ (Chris 28.12.2026)", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
    await db.prisma.appSetting.create({ data: { key: "ygo.setDates", value: JSON.stringify({ at: "2026-12-08T00:00:00.000Z", dates: { MP24: "2024-11-01" } }) } });
  }, DB_TEST_TIMEOUT_MS);
  afterEach(async () => {
    await db.cleanup();
  });

  it("alter Eintrag mit gleichem Namen und Verkäufen: der Bestand aus dem neuen Angebot bleibt 19 % (Import vor dem 01.01.)", async () => {
    const titel = "Yu-Gi-Oh! MP24-DE072 Kashtiratheosis Secret Rare NM 1st";
    const alt = await db.prisma.article.create({ data: { nameNormalized: titel.toLowerCase(), nameRaw: titel, stock: 2, setCode: "MP24-DE072", createdAt: new Date("2025-01-01T00:00:00Z") } });
    await db.prisma.sale.create({ data: { articleId: alt.id, soldAt: new Date("2025-03-01T10:00:00Z"), qty: 1, unitPrice: 3, source: "t" } });
    const ohne = (await loadStichtagPlan(db.prisma)).rows.find((r) => r.id === alt.id);
    expect(ohne?.topf).toBe("25a");
    await db.prisma.einstellEntwurf.create({ data: entwurf(titel, "227681524385") });
    const mit = (await loadStichtagPlan(db.prisma)).rows.find((r) => r.id === alt.id);
    expect(mit?.topf).toBe("19");
  }, DB_TEST_TIMEOUT_MS);

  it("Billbee-Artikel kommt erst nach dem 01.01. (über die eBay-Nummer erkannt): Zugang ist 19 %, auch als Nachkauf eines Alt-Artikels", async () => {
    await applyStichtag(db.prisma, new Date("2027-01-05T10:00:00Z"));
    const titel = "Yu-Gi-Oh! RA03-DE165 Icarus-Angriff Platinum Secret Rare NM 1st";
    await db.prisma.einstellEntwurf.create({ data: entwurf(titel, "227681526977") });
    // Alter Eintrag mit Los (Stichtag) bekommt die Nummer über Billbee und einen Einkauf: ohne Entwurf wäre das ein § 25a-Nachkauf.
    const alt = await db.prisma.article.create({ data: { nameNormalized: "icarus alt", nameRaw: "Icarus alt", stock: 2, ebayItemId: "227681526977", createdAt: new Date("2025-01-01T00:00:00Z") } });
    await db.prisma.stockLot.create({ data: { articleId: alt.id, topf: "25a", menge: 1, rest: 0, herkunft: "stichtag", am: new Date("2026-12-31T23:00:00Z") } });
    await db.prisma.purchase.create({ data: { articleId: alt.id, date: new Date("2027-01-04T10:00:00Z"), qty: 2, unitEk: 0, source: "Billbee-Abgleich" } });
    await abgleichLose(db.prisma);
    const los = await db.prisma.stockLot.findFirst({ where: { articleId: alt.id, herkunft: { not: "stichtag" } } });
    expect(los?.topf).toBe("19");
  }, DB_TEST_TIMEOUT_MS);

  it("Vormerkung von Hand hat Vorrang", () => {
    const r = mitEntwurfTopf(new Set(["a"]), new Set(["b"]), { topf19: new Set(["a", "c"]), topf25a: new Set(["b", "d"]) });
    expect([...r.privat].sort()).toEqual(["a", "d"]);
    expect([...r.ust].sort()).toEqual(["b", "c"]);
  });
});
