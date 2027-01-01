import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { STICHTAG_LISTE_KEY } from "./lotsDb";
import { EK_NACHTRAG, EK_NACHTRAG_KEY, loadEkNachtrag, stichtagEkNachtragen } from "./stichtagEkNachtrag";

const T = 30_000;
const STICHTAG = new Date("2027-01-01T00:00:00Z");

describe("EK-Nachtrag für die Dreireich-Riss-Stichtag-Lose", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
    for (const e of EK_NACHTRAG) {
      await db.prisma.article.create({ data: { id: e.articleId, nameNormalized: e.name.toLowerCase(), nameRaw: e.name, stock: 1, currentEk: null } });
      await db.prisma.stockLot.create({ data: { articleId: e.articleId, topf: "25a", menge: 1, rest: 1, ekBrutto: null, herkunft: "stichtag", am: STICHTAG } });
    }
    // Ein anderes § 25a-Stichtag-Los ohne EK bleibt unberührt.
    const x = await db.prisma.article.create({ data: { nameNormalized: "andere", nameRaw: "ANDERE", stock: 2, currentEk: null } });
    await db.prisma.stockLot.create({ data: { articleId: x.id, topf: "25a", menge: 2, rest: 2, ekBrutto: null, herkunft: "stichtag", am: STICHTAG } });
    const liste = [...EK_NACHTRAG.map((e) => ({ id: e.articleId, name: e.name, topf: "25a", grund: "privat", stueck: 1, ek: null })), { id: x.id, name: "ANDERE", topf: "25a", grund: "nachkauf", stueck: 2, ek: null }];
    await db.prisma.appSetting.create({ data: { key: STICHTAG_LISTE_KEY, value: JSON.stringify(liste) } });
  }, T);
  afterEach(async () => {
    await db.cleanup();
  });

  it("setzt 7 / 5 / 4 € nur auf die drei Lose, vermerkt alt/neu/Quelle und läuft nur einmal", async () => {
    const now = new Date("2027-01-01T12:00:00Z");
    const r = await stichtagEkNachtragen(db.prisma, now);
    expect(r.map((e) => [e.name, e.alt, e.neu]).sort()).toEqual([
      ["GLVI-DE031 Dreireich-Riss Hollows", null, 7],
      ["GLVI-DE037 Dreireich-Riss Savage Storms", null, 5],
      ["GLVI-DE038 Dreireich-Riss Darkness", null, 4],
    ]);
    const lots = await db.prisma.stockLot.findMany({ select: { articleId: true, ekBrutto: true, menge: true, rest: true, topf: true } });
    for (const e of EK_NACHTRAG) expect(lots.find((l) => l.articleId === e.articleId)).toMatchObject({ ekBrutto: e.ek, menge: 1, rest: 1, topf: "25a" });
    expect(lots.filter((l) => l.ekBrutto === null)).toHaveLength(1);
    expect(await db.prisma.stockLot.count()).toBe(4);
    const liste = JSON.parse((await db.prisma.appSetting.findUniqueOrThrow({ where: { key: STICHTAG_LISTE_KEY } })).value) as { name: string; ek: number | null }[];
    expect(liste.map((l) => [l.name, l.ek])).toContainEqual(["ANDERE", null]);
    expect(liste.map((l) => [l.name, l.ek])).toContainEqual(["GLVI-DE031 Dreireich-Riss Hollows", 7]);
    const vermerk = await loadEkNachtrag(db.prisma);
    expect(vermerk).toHaveLength(3);
    expect(vermerk[0]).toMatchObject({ alt: null, am: now.toISOString() });
    expect(vermerk[0].quelle).toContain("05.12.2026");
    // Zweiter Lauf: nichts mehr zu tun, Vermerk bleibt gleich.
    expect(await stichtagEkNachtragen(db.prisma)).toEqual([]);
    expect(await loadEkNachtrag(db.prisma)).toHaveLength(3);
    expect(await db.prisma.appSetting.findUnique({ where: { key: EK_NACHTRAG_KEY } })).not.toBeNull();
  }, T);

  it("überschreibt keinen schon vorhandenen EK", async () => {
    await db.prisma.stockLot.updateMany({ where: { articleId: EK_NACHTRAG[0].articleId }, data: { ekBrutto: 6.5 } });
    const r = await stichtagEkNachtragen(db.prisma);
    expect(r).toHaveLength(2);
    const l = await db.prisma.stockLot.findFirstOrThrow({ where: { articleId: EK_NACHTRAG[0].articleId } });
    expect(l.ekBrutto).toBe(6.5);
  }, T);
});
