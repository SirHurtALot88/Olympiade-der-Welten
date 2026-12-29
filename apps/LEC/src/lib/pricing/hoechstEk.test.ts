import { describe, expect, it } from "vitest";
import { computeEbayFees, computeHk, computeMargin } from "./costEngine";
import { DEFAULT_COST_SETTINGS, withUmsatzsteuer } from "./costSettings";
import { hoechstEk, verkaufspreisAmMarkt } from "./hoechstEk";

const shop = { units365d: 2850, unitsAtOrAboveThreshold: 300 };
const regel = withUmsatzsteuer(DEFAULT_COST_SETTINGS, { satz: 0.19, ekMitRechnung: 0.5 });

describe("verkaufspreisAmMarkt", () => {
  it("Billigkarten gehen zum Preis-Boden, teure zum 1,25-fachen", () => {
    expect(verkaufspreisAmMarkt(1)).toBe(4.99);
    expect(verkaufspreisAmMarkt(60)).toBeCloseTo(75, 5);
  });
});

describe("hoechstEk", () => {
  it("Topf 19 %: beim Höchstpreis bleibt netto genau 0", () => {
    const h = hoechstEk({ markt: 20, kind: "single", shop }, regel)!;
    const s = { ...regel, umsatzsteuer: { satz: 0.19, ekMitRechnung: 1 } };
    const hk = computeHk({ ek: h.topf19!, kind: "single", fixedCostPerUnit: 0, vk: h.vk, shop }, s).total;
    expect(computeMargin(h.vk, hk, s.adFeeRate, s).profit).toBeCloseTo(0, 1);
  });
  it("Topf § 25a: Höchstpreis liegt über dem 19-%-Höchstpreis, weil keine Vorsteuer, aber USt nur auf die Marge", () => {
    const h = hoechstEk({ markt: 20, kind: "single", shop }, regel)!;
    const s = { ...regel, umsatzsteuer: { satz: 0.19, ekMitRechnung: 1 } };
    const sonst = computeHk({ ek: 0, kind: "single", fixedCostPerUnit: 0, vk: h.vk, shop }, s).total;
    const gebNetto = computeEbayFees(h.vk, s.adFeeRate, s).total;
    const ek = h.topf25a!;
    const gewinn = h.vk - gebNetto - sonst - ek - (0.19 / 1.19) * (h.vk - ek);
    expect(gewinn).toBeCloseTo(0, 1);
    expect(h.topf25a!).toBeCloseTo(h.topf19!, 1);
    expect(h.marge19!).toBeLessThan(h.topf19!);
    expect(h.marge25a!).toBeLessThan(h.topf25a!);
    // Marge 25 % im Topf § 25a: Gewinn / Nettoumsatz = 25 %
    const e25 = h.marge25a!;
    const gew = h.vk - gebNetto - sonst - e25 - (0.19 / 1.19) * (h.vk - e25);
    expect(gew / (h.vk - (0.19 / 1.19) * (h.vk - e25))).toBeCloseTo(0.25, 2);
  });
  it("kein Käuferversand: der Höchstpreis hängt nur am Verkaufspreis", () => {
    const a = hoechstEk({ markt: 20, kind: "single", shop }, regel)!;
    const b = hoechstEk({ markt: 20, kind: "single", shop }, { ...regel, shippingSingle: regel.shippingSingle })!;
    expect(a).toEqual(b);
  });
  it("ohne Marktwert keine Zahl; Billigkarte lohnt bei hohem EK nicht", () => {
    expect(hoechstEk({ markt: 0, kind: "single", shop }, regel)).toBeNull();
    const h = hoechstEk({ markt: 0.2, kind: "single", shop }, regel)!;
    expect(h.vk).toBe(4.99);
    expect(h.topf19!).toBeLessThan(4.99);
  });
});
