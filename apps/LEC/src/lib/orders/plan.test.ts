import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { daysFromTo, einkaufBudget, loadMonthPlan, purchasesThisMonth, purchaseTone, loadDb2Target, DEFAULT_DB2_TARGET } from "./plan";

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await db.cleanup();
});

describe("Monat gegen Plan", () => {
  it("Ampel für den Einkauf", () => {
    expect(purchaseTone(80, 100)).toBe("good");
    expect(purchaseTone(105, 100)).toBe("warn");
    expect(purchaseTone(130, 100)).toBe("crit");
    expect(purchaseTone(0, 0)).toBe("good");
  });
  it("Einkäufe des laufenden Monats (Berliner Zeit) mit Einkaufsversand", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "x", nameRaw: "X" } });
    await db.prisma.purchase.createMany({
      data: [
        { articleId: a.id, date: new Date("2026-12-02T10:00:00Z"), qty: 2, unitEk: 3, buyShipping: 1, source: "Billbee" },
        { articleId: a.id, date: new Date("2026-11-30T10:00:00Z"), qty: 5, unitEk: 3, buyShipping: 0, source: "Billbee" },
      ],
    });
    expect(await purchasesThisMonth(db.prisma, new Date("2026-12-03T12:00:00Z"))).toBe(7);
  });
  it("Plan des laufenden Monats aus dem Forecast, anteilig nach Tagen", async () => {
    const p = await loadMonthPlan(db.prisma, new Date("2026-12-03T12:00:00Z"));
    expect(p).not.toBeNull();
    expect(p!.source).toBe("forecast");
    expect(p!.day).toBe(3);
    expect(p!.daysInMonth).toBe(31);
    expect(p!.revenue).toBeGreaterThan(0);
    expect(p!.purchase).toBeGreaterThan(0);
    expect(await loadDb2Target(db.prisma)).toBe(DEFAULT_DB2_TARGET);
  });
});

describe("daysFromTo", () => {
  it("zählt Tage einschließlich, auch über den Monatswechsel", () => {
    expect(daysFromTo("2026-11-30", "2026-12-02")).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
    expect(daysFromTo("2026-12-03", "2026-12-03")).toEqual(["2026-12-03"]);
  });
});

describe("Einkaufsbudget (Ampel für den Einkauf)", () => {
  it("frei, knapp, drüber", () => {
    expect(einkaufBudget(50, 100, false)).toMatchObject({ tone: "good", frei: 50 });
    expect(einkaufBudget(100, 100, true)).toMatchObject({ tone: "warn", frei: 0, fromSheet: true });
    expect(einkaufBudget(130, 100, false)).toMatchObject({ tone: "crit", frei: -30 });
  });
});
