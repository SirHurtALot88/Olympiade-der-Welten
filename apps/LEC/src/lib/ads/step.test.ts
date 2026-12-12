import { describe, expect, it } from "vitest";
import { adFeePerUnit } from "./economics";
import { adCap, decideStep, lowerQuartileByClass, priceClass, type PeriodStats, type StepInput } from "./step";

const period = (o: Partial<PeriodStats> = {}): PeriodStats => ({ days: 14, adImpressions: 280, adSold: 0, organicSold: 0, periodStart: "2027-02-20", ...o });

const base: StepInput = {
  today: "2027-03-10",
  rate: 9,
  rateSince: "2027-02-15",
  prevRate: 9,
  sweetLockUntil: null,
  active: true,
  stock: 3,
  dbBeforeAds: 4,
  price: 12,
  inTest: false,
  current: period(),
  before: null,
  lowQuartileImpressions: null,
  totalAdTempo: 7.4,
};
const step = (o: Partial<StepInput>) => decideStep({ ...base, ...o });

describe("adCap (R3: Bruttopreis)", () => {
  it("4,99-Euro-Karte, DB 1,20 €: 8,4 % statt 10 % (Gebühr frisst genau 35 % des DB)", () => {
    expect(adCap(1.2, 4.99)).toBe(8.4);
    // Gegenprobe: bei 8,4 % kostet die Anzeige 0,419 € = 34,9 % des DB; mit dem alten Nettopreis (4,19 €) waren 10 % = 0,499 € = 41,6 %.
    expect((8.4 / 100) * 4.99 / 1.2).toBeLessThanOrEqual(0.35);
    expect((10 / 100) * 4.99 / 1.2).toBeGreaterThan(0.41);
  });
  it("4,99-Euro-Karte mit wenig DB: niedrige Obergrenze", () => {
    // DB 0,50: 35 % davon = 0,175 € = 3,51 % vom Bruttopreis -> abgerundet 3,5
    expect(adCap(0.5, 4.99)).toBe(3.5);
  });
  it("12,99-Euro-Karte mit gutem DB: Obergrenze 10,7 % (rechnerisch 10,78 %, abgerundet)", () => {
    expect(adCap(4, 12.99)).toBe(10.7);
  });
  it("Untergrenze 2 %, ohne DB der Höchstsatz", () => {
    expect(adCap(0.05, 4.99)).toBe(2);
    expect(adCap(null, null)).toBe(15);
  });
});

describe("decideStep", () => {
  it("4,99-Euro-Karte über der Obergrenze: -1 wegen DB", () => {
    const r = step({ rate: 9, dbBeforeAds: 0.5, price: 4.99, current: null });
    expect(r).toMatchObject({ action: "-1", newRate: 8 });
    expect(r.reason).toContain("frisst zu viel DB");
  });
  it("Obergrenze gilt auch ohne Bericht und ohne Wartezeit", () => {
    expect(step({ rate: 6, rateSince: "2027-03-09", dbBeforeAds: 0.5, price: 4.99, current: null }).action).toBe("-1");
  });
  it("Mindestsatz 2 % wird nie unterschritten", () => {
    expect(step({ rate: 2, dbBeforeAds: 0.05, price: 4.99 }).action).toBe("halten");
    expect(step({ rate: 2.5, dbBeforeAds: 0.05, price: 4.99 }).newRate).toBe(2);
  });
  it("12-Euro-Karte, die gut läuft: Sweetspot suchen mit -1", () => {
    const r = step({ current: period({ adSold: 3, organicSold: 2 }) });
    expect(r).toMatchObject({ action: "-1", newRate: 8, reason: "Sweetspot suchen" });
  });
  it("Maximum 15 %: kein +1 über 15", () => {
    const r = step({ rate: 15, prevRate: 14, dbBeforeAds: null, price: null, current: period({ adSold: 0, organicSold: 0, adImpressions: 10 }), lowQuartileImpressions: 5 });
    expect(r.action).toBe("halten");
  });
  it("kein Verkauf und wenig Sichtbarkeit: +1 bis zur Obergrenze, nie auslisten", () => {
    const r = step({ rate: 5, prevRate: 5, current: period({ adImpressions: 20 }), lowQuartileImpressions: 5 });
    expect(r).toMatchObject({ action: "+1", newRate: 6 });
    expect(r.reason).toContain("Sichtbarkeit");
    // nie über die Obergrenze (hier 5,0 %): der Satz liegt schon dort
    expect(step({ rate: 5, prevRate: 5, dbBeforeAds: 0.72, price: 4.99, current: period({ adImpressions: 20 }), lowQuartileImpressions: 5 })).toMatchObject({ action: "halten", newRate: 5 });
  });
  it("kein Verkauf, aber die Sichtbarkeit ist in Ordnung: halten", () => {
    expect(step({ current: period({ adImpressions: 2000 }), lowQuartileImpressions: 5 }).action).toBe("halten");
  });
  it("Sichtbarkeit fehlt auch bei 30 % Einbruch gegen den Stand vor der Änderung", () => {
    const r = step({ rate: 5, prevRate: 6, current: period({ adImpressions: 140 }), before: period({ adImpressions: 280, adSold: 1 }) });
    expect(r.action).toBe("+1");
  });
  it("Renner mit -1: Tempo fällt um 25 Prozent oder mehr, Rückschritt +1", () => {
    const r = step({ rate: 8, prevRate: 9, current: period({ adSold: 2, organicSold: 1 }), before: period({ adSold: 3, organicSold: 1 }) });
    expect(r).toMatchObject({ action: "+1", newRate: 9 });
    expect(r.reason).toContain("Sweetspot");
  });
  it("Renner mit -1, Tempo hält: weiter senken", () => {
    const r = step({ rate: 8, prevRate: 9, current: period({ adSold: 3, organicSold: 1 }), before: period({ adSold: 3, organicSold: 1 }) });
    expect(r).toMatchObject({ action: "-1", newRate: 7 });
  });
  it("gesperrter Sweetspot: kein weiteres -1", () => {
    const r = step({ rate: 9, prevRate: 8, sweetLockUntil: "2027-04-01", current: period({ adSold: 3, organicSold: 1 }) });
    expect(r.action).toBe("halten");
    expect(r.reason).toContain("gesperrt");
  });
  it("ohne Bestand oder inaktiv: halten", () => {
    expect(step({ stock: 0 }).action).toBe("halten");
    expect(step({ stock: null }).action).toBe("halten");
    expect(step({ active: false }).action).toBe("halten");
  });
  it("Bremse: Gesamttempo unter 90 % von 7,4 sperrt -1, nicht aber die Obergrenze", () => {
    const good = { current: period({ adSold: 3, organicSold: 1 }) };
    expect(step({ ...good, totalAdTempo: 6.5 }).action).toBe("halten");
    expect(step({ ...good, totalAdTempo: 6.7 }).action).toBe("-1");
    expect(step({ ...good, totalAdTempo: 5, dbBeforeAds: 0.5, price: 4.99 }).action).toBe("-1");
  });
  it("warten bei altem Bericht (beginnt nicht nach der Änderung)", () => {
    const r = step({ current: null });
    expect(r.action).toBe("warten");
    expect(r.reason).toBe("Bericht ab 15.02. nötig");
  });
  it("warten in den ersten 14 Tagen nach der Änderung", () => {
    expect(step({ rateSince: "2027-03-01" }).action).toBe("warten");
    expect(step({ rateSince: "2027-02-24" }).action).not.toBe("warten");
  });
  it("Test: Angebote bleiben in Ruhe", () => {
    expect(step({ inTest: true, rate: 9, dbBeforeAds: 0.5, price: 4.99 }).action).toBe("halten");
  });
  it("Startsatz ohne Datum: jeder Bericht zählt, keine Wartezeit", () => {
    expect(step({ rateSince: null, prevRate: null, current: period({ adSold: 3, organicSold: 1 }) }).action).toBe("-1");
  });
});

describe("Preisklassen", () => {
  it("Klassengrenzen", () => {
    expect([2.99, 3, 5.99, 6, 11.99, 12, 24.99, 25].map(priceClass)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });
  it("unteres Viertel je Klasse, zu kleine Klassen ohne Wert", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ price: 4, impressionsPerDay: n }));
    const q = lowerQuartileByClass([...items, { price: 30, impressionsPerDay: 1 }]);
    expect(q[1]).toBe(2);
    expect(q[4]).toBeNull();
  });
});

describe("+1 nur als voller Punkt", () => {
  it("Satz 6 % bei Obergrenze 6,3 %: kein Schritt auf 6,3 %", () => {
    // DB 0,9 €, Preis 5,00 €: Obergrenze 6,3 %; Sichtbarkeit fehlt, aber ein voller Punkt (7 %) passt nicht darunter
    const r = step({ rate: 6, prevRate: 6, dbBeforeAds: 0.9, price: 5, current: period({ adImpressions: 20 }), lowQuartileImpressions: 5 });
    expect(adCap(0.9, 5)).toBe(6.3);
    expect(r.action).toBe("halten");
    expect(r.newRate).toBe(6);
  });
  it("Satz 5 % bei Obergrenze 6,3 %: +1 auf genau 6 %", () => {
    const r = step({ rate: 5, prevRate: 5, dbBeforeAds: 0.9, price: 5, current: period({ adImpressions: 20 }), lowQuartileImpressions: 5 });
    expect(r).toMatchObject({ action: "+1", newRate: 6 });
  });
});

describe("Anzeigengebühr je Stück (R4)", () => {
  it("9 % auf 4,99 € = 0,449 € (nicht 0,377 € auf den Nettopreis)", () => {
    expect(adFeePerUnit(9, 4.99)).toBeCloseTo(0.4491, 4);
    expect(adFeePerUnit(9, 4.99 / 1.19)).toBeCloseTo(0.3774, 4);
  });
  it("Unterschied A (2 %) gegen B (9 %) je Stück: 0,349 € brutto statt 0,293 € netto gerechnet", () => {
    expect(adFeePerUnit(9, 4.99) - adFeePerUnit(2, 4.99)).toBeCloseTo(0.3493, 4);
    expect(adFeePerUnit(9, 4.99 / 1.19) - adFeePerUnit(2, 4.99 / 1.19)).toBeCloseTo(0.2935, 4);
  });
});
