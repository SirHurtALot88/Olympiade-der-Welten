import { afterEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { normalizeArticleName } from "../parsing/name";
import { applyStockChange } from "../orders/persist";
import { bestaetigeZugang, lehneZugangAb, loadUnbestaetigteZugaenge } from "./zugangBestaetigen";
import { applyStichtag } from "./lotsDb";
import { NUR_BESTAETIGT } from "../billbee/einkaufStatus";

const NAME = "Yu-Gi-Oh! ABCD-DE001 Alpha Rare NM";
const NOW = new Date("2027-01-03T10:00:00Z");

describe("Zugang: Lieferung erkennbar oder unbestätigt", () => {
  let db: TestDb;
  afterEach(async () => {
    await db.cleanup();
  });
  async function artikel(stock: number, ek: number | null = 2.1) {
    db = await createTestDb();
    return db.prisma.article.create({ data: { nameNormalized: normalizeArticleName(NAME).normalized, nameRaw: NAME, stock, currentEk: ek, packQty: 1, isCard: true, active: true } });
  }

  it("Anstieg mit gleichem EK und ohne Signal: unbestätigt, zählt in keiner Summe", async () => {
    const a = await artikel(6);
    await applyStockChange(db.prisma, a.id, 6, 8, true, { ek: 2.1, now: NOW });
    const p = await db.prisma.purchase.findFirstOrThrow();
    expect(p).toMatchObject({ qty: 2, status: "unbestaetigt" });
    expect(await db.prisma.purchase.count({ where: NUR_BESTAETIGT })).toBe(0);
    expect(await loadUnbestaetigteZugaenge(db.prisma)).toHaveLength(1);
  });

  it("geänderter EK beim Anstieg: Lieferung erkennbar, sofort bestätigt", async () => {
    const a = await artikel(6, 2.1);
    await applyStockChange(db.prisma, a.id, 6, 8, true, { ek: 2.5, now: NOW });
    expect(await db.prisma.purchase.findFirstOrThrow()).toMatchObject({ qty: 2, status: "bestaetigt" });
  });

  it("EK kurz vorher geändert (erst EK, dann Menge): bestätigt", async () => {
    const a = await artikel(6, 2.5);
    await db.prisma.ekChange.create({ data: { articleId: a.id, before: 2.1, after: 2.5, at: new Date(NOW.getTime() - 3_600_000) } });
    await applyStockChange(db.prisma, a.id, 6, 8, true, { ek: 2.5, now: NOW });
    expect(await db.prisma.purchase.findFirstOrThrow()).toMatchObject({ status: "bestaetigt" });
  });

  it("Gerade nachbestellt (Schätz-EK): bestätigt", async () => {
    const a = await artikel(6, 2.1);
    await db.prisma.article.update({ where: { id: a.id }, data: { reorderedAt: NOW, reorderedQty: 2, reorderedEk: 2.0 } });
    await applyStockChange(db.prisma, a.id, 6, 8, true, { ek: 2.1, now: NOW });
    expect(await db.prisma.purchase.findFirstOrThrow()).toMatchObject({ status: "bestaetigt", source: "Schätzung" });
  });

  it("Bestätigen legt das Steuer-Los an (Rest höchstens der echte Bestand), Ablehnen macht eine Fehlbuchung", async () => {
    const a = await artikel(6);
    await db.prisma.appSetting.create({ data: { key: "ygo.setDates", value: JSON.stringify({ at: "2026-12-08T00:00:00.000Z", dates: {} }) } });
    await applyStichtag(db.prisma, new Date("2027-01-02T08:00:00Z"));
    await applyStockChange(db.prisma, a.id, 6, 8, true, { ek: 2.1, now: NOW });
    const p = await db.prisma.purchase.findFirstOrThrow();
    // Eines der zwei Stück wurde schon verkauft, bevor Chris entscheidet: Bestand jetzt 7.
    await db.prisma.article.update({ where: { id: a.id }, data: { stock: 7 } });
    expect(await bestaetigeZugang(db.prisma, p.id, NOW)).toBe(true);
    expect(await bestaetigeZugang(db.prisma, p.id, NOW)).toBe(false);
    expect(await db.prisma.purchase.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ status: "bestaetigt" });
    const lot = await db.prisma.stockLot.findFirst({ where: { purchaseId: p.id } });
    expect(lot).toMatchObject({ menge: 2 });
    // Stichtag-Los hat 6, Bestand ist 7: vom neuen Los bleibt höchstens 1 übrig.
    expect(lot!.rest).toBe(1);

    const b = await db.prisma.purchase.create({ data: { articleId: a.id, date: NOW, qty: 1, unitEk: 2.1, source: "Billbee-Abgleich", status: "unbestaetigt" } });
    expect(await lehneZugangAb(db.prisma, b.id)).toBe(true);
    expect(await db.prisma.purchase.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({ qty: 0 });
    expect(await loadUnbestaetigteZugaenge(db.prisma)).toHaveLength(0);
  });
});
