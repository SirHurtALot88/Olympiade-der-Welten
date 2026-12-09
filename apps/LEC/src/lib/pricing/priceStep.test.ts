import { describe, expect, it } from "vitest";
import { priceStep, recommendedVk, stepDown, stepLine, stepUp } from "./priceStep";

describe("Stufen auf x,99", () => {
  it("x,99 bleibt x,99", () => {
    expect(stepUp(4.99)).toBe(5.99);
    expect(stepDown(5.99)).toBe(4.99);
    expect(stepUp(12.99)).toBe(13.99);
  });
  it("krumme Preise springen auf die nächste x,99-Stufe", () => {
    expect(stepUp(5.49)).toBe(5.99);
    expect(stepDown(5.49)).toBe(4.99);
    expect(stepUp(5)).toBe(5.99);
    expect(stepDown(5)).toBe(4.99);
  });
});

describe("priceStep", () => {
  it("+1 bei Empfehlung ab 1 € darüber", () => {
    expect(priceStep({ price: 4.99, recommended: 6.1 })).toMatchObject({ action: "+1", newPrice: 5.99 });
  });
  it("-1 bei Empfehlung ab 1 € darunter", () => {
    expect(priceStep({ price: 8.99, recommended: 7.5 })).toMatchObject({ action: "-1", newPrice: 7.99 });
  });
  it("halten bei kleinem Abstand und ohne Empfehlung", () => {
    expect(priceStep({ price: 6.99, recommended: 7.4 }).action).toBe("halten");
    expect(priceStep({ price: 6.99, recommended: null }).action).toBe("halten");
  });
  it("nie unter 4,99", () => {
    const r = priceStep({ price: 4.99, recommended: 2 });
    expect(r.action).toBe("halten");
    expect(r.newPrice).toBe(4.99);
    expect(priceStep({ price: 5.49, recommended: 3 })).toMatchObject({ action: "-1", newPrice: 4.99 });
  });
  it("Ladenhüter nie anheben, aber senken ist erlaubt", () => {
    expect(priceStep({ price: 4.99, recommended: 9, ladenhueter: true }).action).toBe("halten");
    // F10: Senken bleibt auch beim Ladenhüter erlaubt, nur Erhöhungen sind gesperrt.
    expect(priceStep({ price: 9.99, recommended: 7, ladenhueter: true })).toMatchObject({ action: "-1", newPrice: 8.99 });
  });
  it("Renner schon ab 0,50 € Abstand", () => {
    expect(priceStep({ price: 6.99, recommended: 7.6 }).action).toBe("halten");
    expect(priceStep({ price: 6.99, recommended: 7.6, paceMonth: 3, coverMonths: 1 })).toMatchObject({ action: "+1", newPrice: 7.99 });
    expect(priceStep({ price: 6.99, recommended: 7.6, paceMonth: 3, coverMonths: 9 }).action).toBe("halten");
  });
  it("Zeile nur bei Schritt", () => {
    expect(stepLine(priceStep({ price: 4.99, recommended: 6.5 }), 4.99)).toContain("5,99 €");
    expect(stepLine(priceStep({ price: 4.99, recommended: 4.99 }), 4.99)).toBeNull();
  });
});

describe("recommendedVk", () => {
  it("dynamischer VK hat Vorrang, sonst Mitte der Spanne, aber immer in der Zielspanne", () => {
    expect(recommendedVk({ dynamicVk: 5.5, targetMin: 5, targetOpt: 6 })).toBe(5.5);
    expect(recommendedVk({ dynamicVk: 7.99, targetMin: 5, targetOpt: 6 })).toBe(6);
    expect(recommendedVk({ dynamicVk: 3.99, targetMin: 5, targetOpt: 6 })).toBe(5);
    expect(recommendedVk({ dynamicVk: null, targetMin: 5, targetOpt: 7 })).toBe(6);
    expect(recommendedVk({ dynamicVk: 7.99, targetMin: null, targetOpt: null })).toBe(7.99);
    expect(recommendedVk(null)).toBeNull();
  });
  it("Chris 09.12.: Preis in der Spanne (13,99 in 13,02–15,42, dynamisch 12,99) wird nicht gesenkt", () => {
    const m = { dynamicVk: 12.99, targetMin: 13.02, targetOpt: 15.42 };
    expect(recommendedVk(m, 13.99)).toBe(13.99);
    expect(priceStep({ price: 13.99, recommended: recommendedVk(m, 13.99) }).action).toBe("halten");
  });
  it("Preis über der Spanne: Empfehlung ist das obere Ende (höchste ,99 bis zum Optimum)", () => {
    const m = { dynamicVk: 12.99, targetMin: 13.02, targetOpt: 15.42 };
    expect(recommendedVk(m, 19.99)).toBe(14.99);
    expect(recommendedVk({ dynamicVk: null, targetMin: 27.08, targetOpt: 28.71 }, 29.99)).toBe(27.99);
    // Spanne ohne ,99-Stufe: das obere Ende selbst
    expect(recommendedVk({ dynamicVk: null, targetMin: 13.02, targetOpt: 13.8 }, 15.99)).toBe(13.8);
  });
  it("Preis unter der Spanne: Empfehlung in der Spanne (anheben)", () => {
    const m = { dynamicVk: 12.99, targetMin: 13.02, targetOpt: 15.42 };
    expect(recommendedVk(m, 9.99)).toBe(13.02);
    expect(recommendedVk({ dynamicVk: 14.5, targetMin: 13.02, targetOpt: 15.42 }, 9.99)).toBe(14.5);
  });
});
