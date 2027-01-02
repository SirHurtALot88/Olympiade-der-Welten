import { describe, expect, it } from "vitest";
import { createTestDb } from "../pipeline/testDb";
import { normalizeArticleName } from "../parsing/name";
import { neutralisiereFehlbuchung } from "./purchases";

describe("neutralisiereFehlbuchung", () => {
  it("setzt Menge und Los auf 0, löscht nichts und ist wiederholbar", async () => {
    const db = await createTestDb();
    const name = "Yu-Gi-Oh! ABCD-DE001 Alpha Rare NM";
    const a = await db.prisma.article.create({ data: { nameNormalized: normalizeArticleName(name).normalized, nameRaw: name, stock: 6, packQty: 1, isCard: true, active: true } });
    const p = await db.prisma.purchase.create({ data: { articleId: a.id, date: new Date(), qty: 2, unitEk: 2.1, buyShipping: 0.73, source: "Billbee-Abgleich" } });
    await db.prisma.stockLot.create({ data: { articleId: a.id, topf: "25a", menge: 2, rest: 2, ekBrutto: 2.1, herkunft: "nachkauf", purchaseId: p.id, am: new Date() } });
    expect(await neutralisiereFehlbuchung(db.prisma, p.id)).toBe(true);
    expect(await neutralisiereFehlbuchung(db.prisma, p.id)).toBe(false);
    const n = await db.prisma.purchase.findUnique({ where: { id: p.id } });
    expect(n).toMatchObject({ qty: 0, buyShipping: 0 });
    expect(n!.source).toContain("ursprünglich 2 Stück");
    const lot = await db.prisma.stockLot.findFirst({ where: { purchaseId: p.id } });
    expect(lot).toMatchObject({ menge: 0, rest: 0 });
    await db.cleanup();
  });
});
