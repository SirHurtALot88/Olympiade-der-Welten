import { describe, expect, it } from "vitest";
import { assessClearance, clearanceTotals, isClearanceCandidate, type ClearanceInput } from "./clearance";

const base: ClearanceInput = { active: true, hidden: false, stock: 4, ek: 1, price: 4.99, marketValue: 5, daysSinceSale: 400 };

describe("Abverkauf Ladenhüter", () => {
  it("nur mit Bestand, aktiv, nie verkauft oder über 365 Tage", () => {
    expect(isClearanceCandidate(base)).toBe(true);
    // Nie verkauft zählt nur mit Listungsalter: seit 365 Tagen gelistet = Ladenhüter, frisch gelistet nicht (P6).
    expect(isClearanceCandidate({ ...base, daysSinceSale: null, listedDays: 365 })).toBe(true);
    expect(isClearanceCandidate({ ...base, daysSinceSale: null, listedDays: 364 })).toBe(false);
    expect(isClearanceCandidate({ ...base, daysSinceSale: null, listedDays: null })).toBe(false);
    expect(isClearanceCandidate({ ...base, daysSinceSale: 365 })).toBe(false);
    expect(isClearanceCandidate({ ...base, stock: 0 })).toBe(false);
    expect(isClearanceCandidate({ ...base, active: false })).toBe(false);
    expect(isClearanceCandidate({ ...base, hidden: true })).toBe(false);
    expect(assessClearance({ ...base, daysSinceSale: 100 })).toBeNull();
  });
  it("Aktion, wenn der Marktwert nicht unter dem Preis liegt", () => {
    expect(assessClearance(base)).toMatchObject({ action: "aktion", bound: 4, atMarket: 20, neverSold: false });
  });
  it("Bündel bei Marktwert unter 3 €", () => {
    expect(assessClearance({ ...base, marketValue: 2, ek: 1 })?.action).toBe("buendel");
  });
  it("auslisten, wenn Marktwert unter EK und unter 4,99 €", () => {
    expect(assessClearance({ ...base, marketValue: 2, ek: 3 })?.action).toBe("auslisten");
  });
  it("prüfen ohne Marktwert oder bei Preis über Markt", () => {
    expect(assessClearance({ ...base, marketValue: null })?.action).toBe("pruefen");
    expect(assessClearance({ ...base, marketValue: 3.5, price: 4.99 })?.action).toBe("pruefen");
  });
  it("Summen", () => {
    const items = [assessClearance(base)!, assessClearance({ ...base, daysSinceSale: null, listedDays: 500, stock: 2, ek: 2.5 })!];
    expect(clearanceTotals(items)).toEqual({ bound: 9, pieces: 6, cards: 2 });
  });
});
