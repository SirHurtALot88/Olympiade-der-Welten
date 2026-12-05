import { describe, expect, it } from "vitest";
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
  netPrice: 12,
  inTest: false,
  current: period(),
  before: null,
  lowQuartileImpressions: null,
  totalAdTempo: 7.4,
};
const step = (o: Partial<StepInput>) => decideStep({ ...base, ...o });

describe("adCap", () => {
  it("4,99-Euro-Karte: wenig DB, niedrige Obergrenze", () => {
    // Netto 4,19, DB 0,50: 35 % davon = 0,175 = 4,17 % -> abgerundet 4,1
    expect(adCap(0.5, 4.99 / 1.19)).toBe(4.1);
  });
  it("12-Euro-Karte mit gutem DB: höchstens 10 %", () => {
    expect(adCap(3.5, 12 / 1.19)).toBe(10);
  });
  it("Untergrenze 2 %, ohne DB der Höchstsatz", () => {
    expect(adCap(0.05, 4.19)).toBe(2);
    expect(adCap(null, null)).toBe(10);
  });
});

describe("decideStep", () => {
  it("4,99-Euro-Karte über der Obergrenze: -1 wegen DB", () => {
    const r = step({ rate: 9, dbBeforeAds: 0.5, netPrice: 4.19, current: null });
    expect(r).toMatchObject({ action: "-1", newRate: 8 });
    expect(r.reason).toContain("frisst zu viel DB");
  });
  it("Obergrenze gilt auch ohne Bericht und ohne Wartezeit", () => {
    expect(step({ rate: 6, rateSince: "2027-03-09", dbBeforeAds: 0.5, netPrice: 4.19, current: null }).action).toBe("-1");
  });
  it("Mindestsatz 2 % wird nie unterschritten", () => {
    expect(step({ rate: 2, dbBeforeAds: 0.05, netPrice: 4.19 }).action).toBe("halten");
    expect(step({ rate: 2.5, dbBeforeAds: 0.05, netPrice: 4.19 }).newRate).toBe(2);
  });
  it("12-Euro-Karte, die gut läuft: Sweetspot suchen mit -1", () => {
    const r = step({ current: period({ adSold: 3, organicSold: 2 }) });
    expect(r).toMatchObject({ action: "-1", newRate: 8, reason: "Sweetspot suchen" });
  });
  it("Maximum 10 %: kein +1 über 10", () => {
    const r = step({ rate: 10, prevRate: 9, current: period({ adSold: 0, organicSold: 0, adImpressions: 10 }), lowQuartileImpressions: 5 });
    expect(r.action).toBe("halten");
  });
  it("kein Verkauf und wenig Sichtbarkeit: +1 bis zur Obergrenze, nie auslisten", () => {
    const r = step({ rate: 5, prevRate: 5, current: period({ adImpressions: 20 }), lowQuartileImpressions: 5 });
    expect(r).toMatchObject({ action: "+1", newRate: 6 });
    expect(r.reason).toContain("Sichtbarkeit");
    // nie über die Obergrenze (hier 5,0 %): der Satz liegt schon dort
    expect(step({ rate: 5, prevRate: 5, dbBeforeAds: 0.6, netPrice: 4.19, current: period({ adImpressions: 20 }), lowQuartileImpressions: 5 })).toMatchObject({ action: "halten", newRate: 5 });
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
    expect(step({ ...good, totalAdTempo: 5, dbBeforeAds: 0.5, netPrice: 4.19 }).action).toBe("-1");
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
    expect(step({ inTest: true, rate: 9, dbBeforeAds: 0.5, netPrice: 4.19 }).action).toBe("halten");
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
