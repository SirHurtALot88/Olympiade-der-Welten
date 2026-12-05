import { describe, expect, it } from "vitest";
import { effektMitBereich, evaluateTest, type TestSale } from "./evaluate";
import { honestyRecommended, pickRenner, planHonesty } from "./honesty";
import { seedFromText, splitByLot } from "./split";

const ids = Array.from({ length: 50 }, (_, i) => `art-${String(i).padStart(2, "0")}`);

describe("Los-Aufteilung", () => {
  it("ist mit festem Saatwert reproduzierbar, unabhängig von der Reihenfolge", () => {
    const x = splitByLot(ids, 42);
    const y = splitByLot([...ids].reverse(), 42);
    expect(y).toEqual(x);
    expect(splitByLot(ids, 43)).not.toEqual(x);
  });
  it("teilt disjunkt und vollständig 25 zu 25", () => {
    const { a, b } = splitByLot(ids, seedFromText("test"));
    expect(a).toHaveLength(25);
    expect(b).toHaveLength(25);
    expect(a.filter((i) => b.includes(i))).toEqual([]);
    expect([...a, ...b].sort()).toEqual(ids);
  });
  it("Doppelte zählen einmal, bei ungerader Zahl bekommt A weniger", () => {
    const { a, b } = splitByLot(["x", "x", "y", "z"], 1);
    expect(a.length + b.length).toBe(3);
    expect(a).toHaveLength(1);
  });
});

describe("Ehrlichkeitsprobe", () => {
  it("wählt die 50 Renner mit Bestand und aktivem Angebot", () => {
    const items = Array.from({ length: 80 }, (_, i) => ({ articleId: `a${String(i).padStart(2, "0")}`, sold90: 100 - i, stock: i === 3 ? 0 : 5, offerActive: i !== 4 }));
    const r = pickRenner(items);
    expect(r).toHaveLength(50);
    expect(r).not.toContain("a03");
    expect(r).not.toContain("a04");
    expect(r[0]).toBe("a00");
    expect(r[49]).toBe("a51");
  });
  it("Plan: gleicher Starttag gleiche Gruppen", () => {
    const x = planHonesty(ids, "2027-02-02");
    expect(planHonesty(ids, "2027-02-02")).toEqual(x);
    expect(planHonesty(ids, "2027-02-03").a).not.toEqual(x.a);
  });
  it("empfohlen ab Februar", () => {
    expect(honestyRecommended("2027-01-20")).toBe(false);
    expect(honestyRecommended("2027-02-01")).toBe(true);
  });
});

describe("Auswertung", () => {
  const day = (n: number) => new Date(Date.UTC(2027, 1, 1 + n, 12));
  const sale = (articleId: string, n: number, qty = 1, unitPrice = 10): TestSale => ({ articleId, soldAt: day(n), qty, unitPrice });
  it("vergleicht je Gruppe Test und Wochen davor und A gegen B", () => {
    // Test: Tag 0 bis 28; davor: Tag -28 bis 0. A verkauft im Test 14 statt 28 Stück, B bleibt bei 28.
    const sales: TestSale[] = [];
    for (let i = 0; i < 28; i++) {
      sales.push(sale("b1", -28 + i), sale("b1", i), sale("a1", -28 + i));
      if (i % 2 === 0) sales.push(sale("a1", i));
    }
    const ev = evaluateTest(sales, ["a1"], ["b1"], day(0), day(28), (s, g) => s.qty * (g === "a" ? 3 : 2));
    expect(ev.during.a.piecesPerDay).toBeCloseTo(14 / 28, 6);
    expect(ev.before.a.piecesPerDay).toBeCloseTo(1, 6);
    expect(ev.vsBefore.a.pieces).toBeCloseTo(-0.5, 6);
    expect(ev.vsBefore.b.pieces).toBeCloseTo(0, 6);
    expect(ev.aVsB.during.pieces).toBeCloseTo(-0.5, 6);
    expect(ev.aVsB.before.pieces).toBeCloseTo(0, 6);
    expect(ev.during.a.revenuePerDay).toBeCloseTo(5, 6);
    expect(ev.during.a.dbPerDay).toBeCloseTo((14 * 3) / 28, 6);
  });
  it("ohne Basis keine Änderungsrate", () => {
    const ev = evaluateTest([sale("a1", 1)], ["a1"], ["b1"], day(0), day(28), () => 1);
    expect(ev.vsBefore.a.pieces).toBeNull();
  });
});

describe("Effekt mit 95-%-Bereich", () => {
  const gs = (pieces: number) => ({ articles: 25, pieces, revenue: 0, db: 0, piecesPerDay: 0, revenuePerDay: 0, dbPerDay: 0 });
  const win = (a: number, b: number) => ({ from: new Date(0), to: new Date(0), days: 28, a: gs(a), b: gs(b) });
  it("je 20 Verkäufe: Bereich etwa Faktor 0,42 bis 2,4, also nichts erkennbar", () => {
    const e = effektMitBereich({ during: win(20, 20), before: win(20, 20) })!;
    expect(e.effekt).toBeCloseTo(0, 10);
    expect(1 + e.low).toBeCloseTo(0.42, 1);
    expect(1 + e.high).toBeCloseTo(2.4, 1);
    expect(e.erkennbar).toBe(false);
  });
  it("je 80 Verkäufe und A klar vorn (+100 %): erkennbar", () => {
    const e = effektMitBereich({ during: win(160, 80), before: win(80, 80) })!;
    expect(e.effekt).toBeCloseTo(1, 10);
    expect(e.low).toBeGreaterThan(0);
    expect(e.erkennbar).toBe(true);
  });
  it("leere Zelle: kein Ergebnis", () => {
    expect(effektMitBereich({ during: win(0, 5), before: win(5, 5) })).toBeNull();
  });
});
