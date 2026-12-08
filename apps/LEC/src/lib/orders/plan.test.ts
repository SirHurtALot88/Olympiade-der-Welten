import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { daysFromTo, einkaufBudget, einkaufGegenPlan, loadMonthPlan, purchasesThisMonth, purchaseTone, loadDb2Target, DEFAULT_DB2_TARGET } from "./plan";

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

describe("Einkauf gegen Plan im Monat", () => {
  // Plan Dezember: 2.000 € Umsatz, 400 € Einkauf, 500 € Ergebnis; heute ist ein Fünftel des Monats um.
  const plan = { revenue: 2000, purchase: 400, profit: 500, share: 0.2 };
  it("Quote, Gewinn zum Plan und was bis Monatsende frei ist", () => {
    // Ist: 320 € Umsatz, alle mit EK; Rohertrag 220, Deckungsbeitrag 160 → direkte Kosten 60; Fixkosten 30; Einkauf aus der Tabelle 150.
    const s = { revenue: 320, ust: 0, gross: 220, profit: 160, profitRevenue: 320 };
    const r = einkaufGegenPlan(s, 30, 150, true, plan);
    expect(r.quote).toBeCloseTo(150 / 320, 6);
    expect(r.planQuote).toBeCloseTo(0.2, 6);
    // Ergebnis = 320 − 60 − 30 − 150 = 80; Plan bis heute 100 → 20 € fehlen.
    expect(r.profit).toBeCloseTo(80, 6);
    expect(r.planProfit).toBeCloseTo(100, 6);
    expect(r.gap).toBeCloseTo(-20, 6);
    // Vor Einkauf: Ist 230, Plan (500 + 400) × 0,2 = 180 → +50. Frei = 400 − 150 + 50 = 300.
    expect(r.frei).toBeCloseTo(300, 6);
    // Probe: 300 € Einkauf im Rest, Rest des Monats nach Plan (Ergebnis vor Einkauf 720) → Monat = 230 + 720 − 150 − 300 = 500 = Plan.
    expect(230 + 720 - 150 - r.frei!).toBeCloseTo(plan.profit, 6);
    // Bis heute: Plan-Einkauf bis heute 80 − 150 + 50 = −20 (heute schon 20 € über dem anteiligen Plan); Monat minus Rest-Plan 320.
    expect(r.planPurchaseToDate).toBeCloseTo(80, 6);
    expect(r.freiHeute).toBeCloseTo(-20, 6);
    expect(r.frei! - r.freiHeute!).toBeCloseTo(400 * 0.8, 6);
  });
  it("Bestellungen ohne EK bekommen dieselbe Kostenquote, ohne Gewinn bleibt alles offen", () => {
    const r = einkaufGegenPlan({ revenue: 400, ust: 0, gross: 220, profit: 160, profitRevenue: 320 }, 30, 150, false, plan);
    // direkte Kosten 60 × 400/320 = 75 → Ergebnis 400 − 75 − 30 − 150 = 145.
    expect(r.profit).toBeCloseTo(145, 6);
    const offen = einkaufGegenPlan({ revenue: 100, ust: 0, gross: null, profit: null, profitRevenue: 0 }, 30, 50, true, plan);
    expect(offen.gap).toBeNull();
    expect(offen.frei).toBeNull();
    expect(offen.freiHeute).toBeNull();
    expect(offen.quote).toBeCloseTo(0.5, 6);
  });
});
