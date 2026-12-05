import { describe, expect, it } from "vitest";
import { pickSmallPriceGroups, type SmallPriceCandidate } from "./smallPriceTest";

const card = (n: number, over: Partial<SmallPriceCandidate> = {}): SmallPriceCandidate => ({ articleId: `a${String(n).padStart(3, "0")}`, active: true, hidden: false, stock: 3, price: 4.99, units365: 2, ...over });
const many = (n: number) => Array.from({ length: n }, (_, i) => card(i));

describe("Kleinpreis-Test Gruppenauswahl", () => {
  it("zieht 40 Test- und 40 Vergleichskarten, ohne Überschneidung", () => {
    const g = pickSmallPriceGroups(many(200));
    expect(g.test).toHaveLength(40);
    expect(g.control).toHaveLength(40);
    expect(new Set([...g.test, ...g.control]).size).toBe(80);
    expect(g.eligible).toBe(200);
  });
  it("ist reproduzierbar, auch bei anderer Reihenfolge der Eingabe", () => {
    const a = pickSmallPriceGroups(many(100));
    const b = pickSmallPriceGroups([...many(100)].reverse());
    expect(b).toEqual(a);
    expect(pickSmallPriceGroups(many(100), { seed: 7 }).test).not.toEqual(a.test);
  });
  it("nimmt nur aktive 4,99-€-Karten mit Bestand und Verkäufen", () => {
    const g = pickSmallPriceGroups([card(1), card(2, { price: 5.99 }), card(3, { stock: 0 }), card(4, { units365: 0 }), card(5, { active: false }), card(6, { hidden: true }), card(7)]);
    expect(g.eligible).toBe(2);
    expect([...g.test, ...g.control].sort()).toEqual(["a001", "a007"]);
  });
  it("teilt gleich groß, wenn wenig Karten da sind", () => {
    const g = pickSmallPriceGroups(many(11));
    expect(g.test).toHaveLength(5);
    expect(g.control).toHaveLength(5);
  });
});
