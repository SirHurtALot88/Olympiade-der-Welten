import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { loadMonthRows } from "../orders/archive";
import { loadOrdersContext } from "../orders/view";
import { startOfBerlinDay } from "../orders/days";
import { loadTaxOrders, loadTaxOrdersLive } from "../tax/load";
import { abschlussHolen } from "./abschluss";
import { abschlussLauf } from "./nachtlauf";

const pos = [{ title: "Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", qty: 1, unitPrice: 5 }];

describe("Zwischenspeicher abgeschlossener Monate und Quartale", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
    await db.prisma.shopOrder.create({ data: { ref: "A1", placedAt: new Date("2026-08-10T10:00:00Z"), country: "FR", items: { create: pos } } });
    await db.prisma.shopOrder.create({ data: { ref: "A2", placedAt: new Date("2026-09-05T10:00:00Z"), items: { create: pos } } });
    await db.prisma.shopOrder.create({ data: { ref: "A3", placedAt: new Date("2026-11-05T10:00:00Z"), items: { create: pos } } });
  });
  afterEach(async () => {
    await db.cleanup();
  });

  it("abschlussHolen rechnet einmal und liest danach den Stand; anderer Fingerabdruck rechnet neu", async () => {
    let n = 0;
    const f = () => abschlussHolen(db.prisma, "t", "fp1", async () => ++n);
    expect(await f()).toBe(1);
    expect(await f()).toBe(1);
    expect(await abschlussHolen(db.prisma, "t", "fp2", async () => ++n)).toBe(2);
    expect(await abschlussHolen(db.prisma, "t", "fp2", async () => ++n, true)).toBe(3);
  });

  it("Steuerbestellungen: abgeschlossene Quartale aus dem Speicher, gleiches Ergebnis wie live, Änderung wird bemerkt", async () => {
    const heute = "2026-12-13";
    const live = await loadTaxOrdersLive(db.prisma, "2026-01-01", "2026-12-31");
    const a = await loadTaxOrders(db.prisma, "2026-01-01", "2026-12-31", { heute });
    expect(a).toEqual(live);
    expect(await db.prisma.appSetting.findUnique({ where: { key: "abschluss:steuer-bestellungen-v2:2026-Q3" } })).not.toBeNull();
    // Q4 läuft noch: nicht gespeichert.
    expect(await db.prisma.appSetting.findUnique({ where: { key: "abschluss:steuer-bestellungen-v2:2026-Q4" } })).toBeNull();
    // Nachträglich Versanddatum gesetzt (Q3-Bestellung geht erst im Q4 raus): der Fingerabdruck ändert sich, das Ergebnis folgt.
    await db.prisma.shopOrder.update({ where: { ref: "A2" }, data: { shippedAt: new Date("2026-10-02T08:00:00Z") } });
    const b = await loadTaxOrders(db.prisma, "2026-07-01", "2026-09-30", { heute });
    expect(b).toEqual(await loadTaxOrdersLive(db.prisma, "2026-07-01", "2026-09-30"));
    expect(b).toHaveLength(1);
  });

  it("Monatszeilen: voller Monat aus dem Speicher, gleiche Zahlen wie neu gerechnet", async () => {
    const ctx = await loadOrdersContext(db.prisma);
    const now = new Date("2026-12-13T09:00:00Z");
    const since = startOfBerlinDay("2026-11-12");
    const erst = await loadMonthRows(db.prisma, ctx, since, now);
    const zweit = await loadMonthRows(db.prisma, ctx, since, now);
    const frisch = await loadMonthRows(db.prisma, ctx, since, now, { neu: true });
    expect(erst.map((r) => r.month)).toEqual(["2026-11", "2026-09", "2026-08"]);
    expect(zweit).toEqual(erst);
    expect(frisch).toEqual(erst);
    expect(await db.prisma.appSetting.findUnique({ where: { key: "abschluss:bestellungen-monat:2026-09" } })).not.toBeNull();
    // 2026-11 reicht über den Fensteranfang (12.11.): wird nie gespeichert.
    expect(await db.prisma.appSetting.findUnique({ where: { key: "abschluss:bestellungen-monat:2026-11" } })).toBeNull();
    // Neue Bestellung im September: Zahl ändert sich.
    await db.prisma.shopOrder.create({ data: { ref: "A4", placedAt: new Date("2026-09-06T10:00:00Z"), items: { create: pos } } });
    const danach = await loadMonthRows(db.prisma, ctx, since, now);
    expect(danach.find((r) => r.month === "2026-09")!.count).toBe(2);
  });

  it("Nachtlauf füllt Monate und Quartale", async () => {
    const r = await abschlussLauf(db.prisma, { neu: true, jetzt: new Date("2026-12-13T04:00:00Z") });
    expect(r.steuerJahre).toBe(1);
    expect(await db.prisma.appSetting.count({ where: { key: { startsWith: "abschluss:" } } })).toBeGreaterThanOrEqual(3);
  });
});
