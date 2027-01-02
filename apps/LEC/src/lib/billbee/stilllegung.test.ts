import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { ebayNummernAusArtikel, stilllegeBeendete, type StilllegungClient } from "./stilllegung";

const NOW = new Date("2027-01-05T12:00:00Z");
const ENDE = new Date("2027-01-01T12:00:00Z");

function fake(quellen: Record<string, string[]> = {}): StilllegungClient & { gesetzt: unknown[] } {
  const gesetzt: unknown[] = [];
  return {
    gesetzt,
    async get<T>(path: string) {
      const id = path.split("/").pop() as string;
      return { Data: { Sources: (quellen[id] ?? []).map((n) => ({ Source: "eBay", SourceId: n })) } } as T;
    },
    async send<T>(_m: string, _p: string, body?: unknown) {
      gesetzt.push(body);
      return { Data: { CurrentStock: 0 } } as T;
    },
  };
}

describe("stilllegeBeendete", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  });
  afterEach(async () => {
    await db.cleanup();
  });
  const art = (n: string, extra: Record<string, unknown> = {}) =>
    db.prisma.article.create({ data: { nameNormalized: n, nameRaw: n, stock: 2, active: true, billbeeId: `id-${n}`, ebayActive: false, ebayEndedAt: ENDE, ...extra } });

  it("liest alle eBay-Nummern aus den Billbee-Quellen", () => {
    expect(ebayNummernAusArtikel({ Data: { Sources: [{ Source: "ebay", SourceId: "224922756161" }, { Source: "Shopify", SourceId: "123456789012" }] } })).toEqual(["224922756161"]);
  });

  it("nullt beendete Angebote in Billbee und LEC, protokolliert; der erste Lauf ist eine Probe mit 5 Artikeln", async () => {
    for (let i = 1; i <= 7; i++) await art(`a${i}`);
    const c = fake();
    const r1 = await stilllegeBeendete(db.prisma, { client: c, now: NOW, env: {} });
    expect(r1).toMatchObject({ kandidaten: 7, verarbeitet: 5, probe: true });
    expect(c.gesetzt).toHaveLength(5);
    expect(await db.prisma.article.count({ where: { stock: 0 } })).toBe(5);
    expect(await db.prisma.appSetting.count({ where: { key: { startsWith: "stilllegung-" } } })).toBe(1);
    const r2 = await stilllegeBeendete(db.prisma, { client: c, now: new Date(NOW.getTime() + 3600_000), env: {} });
    expect(r2).toMatchObject({ kandidaten: 2, verarbeitet: 2, probe: false });
    expect(await db.prisma.article.count({ where: { stock: 0 } })).toBe(7);
    expect(await db.prisma.article.count()).toBe(7);
  });

  it("lässt Ausnahmen in Ruhe: jünger als ein Tag, anderes Angebot läuft, Zugang nach dem Ende, Notbremse", async () => {
    await art("jung", { ebayEndedAt: new Date(NOW.getTime() - 3600_000) });
    const anderes = await art("anderes");
    await db.prisma.article.create({ data: { nameNormalized: "laeuft", nameRaw: "laeuft", stock: 1, active: true, ebayActive: true, ebayItemId: "226000000001" } });
    const zugang = await art("zugang");
    await db.prisma.stockMovement.create({ data: { articleId: zugang.id, before: 0, after: 2, at: new Date("2027-01-02T10:00:00Z") } });
    const c = fake({ [`id-anderes`]: ["226000000001"] });
    const r = await stilllegeBeendete(db.prisma, { client: c, now: NOW, env: {} });
    expect(r.verarbeitet).toBe(0);
    expect(r.uebersprungen.map((u) => u.grund).sort()).toEqual(["Bestandszugang nach dem Ende", "anderes eBay-Angebot läuft"]);
    expect((await db.prisma.article.findUnique({ where: { id: anderes.id } }))!.stock).toBe(2);
    expect((await stilllegeBeendete(db.prisma, { client: c, now: NOW, env: { LEC_STILLLEGUNG: "aus" } })).aktiv).toBe(false);
  });

  it("hält bei auffällig vielen Treffern an", async () => {
    for (let i = 0; i < 451; i++) await art(`m${i}`);
    const c = fake();
    const r = await stilllegeBeendete(db.prisma, { client: c, now: NOW, env: {} });
    expect(r).toMatchObject({ gestoppt: true, verarbeitet: 0 });
    expect(c.gesetzt).toHaveLength(0);
    expect(await db.prisma.appSetting.count({ where: { key: { startsWith: "stilllegung-stopp-" } } })).toBe(1);
  });
});
