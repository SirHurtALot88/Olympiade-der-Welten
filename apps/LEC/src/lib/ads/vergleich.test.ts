import { describe, expect, it } from "vitest";
import { PREISKLASSEN, auswertungNachSatz, bandOf, deltaGegenKalk, deltaGegenVorher, kalkProzent, preisklasseOf, satzVorher, sumDelta, sumZeilen, tatsaechlicherSatz, verlaufWoche, type VergleichZeile } from "./vergleich";

const z = (o: Partial<VergleichZeile> = {}): VergleichZeile => ({ adImpressions: 100, adClicks: 4, adSold: 2, organicSold: 1, organicImpressions: 200, adRevenue: 100, adFees: 12, rate: 12, price: 5, ...o });

describe("Kalk-Satz und tatsächlicher Satz", () => {
  it("rechnet den Kostensatz in Prozent um", () => {
    expect(kalkProzent(0.094)).toBe(9.4);
    expect(kalkProzent(0.092)).toBe(9.2);
  });
  it("tatsächlicher Satz = Gebühr ÷ Umsatz, ohne Umsatz der eingestellte Satz", () => {
    expect(tatsaechlicherSatz(z())).toBe(12);
    expect(tatsaechlicherSatz(z({ adRevenue: 0, adFees: 0, rate: 7 }))).toBe(7);
    expect(tatsaechlicherSatz(z({ adRevenue: 0, adFees: 0, rate: null }))).toBeNull();
  });
});

describe("Mehrkosten und Ersparnis", () => {
  it("gegen Kalk-Satz: (12 − 9,4) % von 100 € = +2,60 € Mehrkosten", () => {
    expect(deltaGegenKalk(z(), 9.4)).toBe(2.6);
  });
  it("Ersparnis ist negativ: 6 % statt 9,4 % bei 200 € = −6,80 €", () => {
    expect(deltaGegenKalk(z({ adRevenue: 200, adFees: 12, rate: 6 }), 9.4)).toBe(-6.8);
  });
  it("gegen Satz vorher; ohne Vorher-Satz null", () => {
    expect(deltaGegenVorher(z(), 9)).toBe(3);
    expect(deltaGegenVorher(z(), null)).toBeNull();
  });
  it("Umsatz 0: keine Gebühr, kein Delta", () => {
    const leer = z({ adRevenue: 0, adFees: 0, rate: 12 });
    expect(deltaGegenKalk(leer, 9.4)).toBe(0);
    expect(deltaGegenVorher(leer, 9)).toBe(0);
  });
  it("Summen ignorieren fehlende Werte", () => {
    expect(sumDelta([{ kalk: 2.6, vorher: 3 }, { kalk: -1.1, vorher: null }, { kalk: null, vorher: -0.5 }])).toEqual({ kalk: 1.5, vorher: 2.5 });
  });
});

describe("Satz vor der LEC-Steuerung", () => {
  it("letzter Satz vor der ersten Nicht-Start-Änderung", () => {
    expect(satzVorher([{ rate: 9, prevRate: null, source: "start" }, { rate: 8, prevRate: 9, source: "regel" }, { rate: 7, prevRate: 8, source: "regel" }], 11)).toBe(9);
  });
  it("Änderung am Anfang: ihr prevRate", () => {
    expect(satzVorher([{ rate: 8, prevRate: 9, source: "regel" }], 11)).toBe(9);
  });
  it("ohne Anker: tatsächlicher Satz der ersten Woche", () => {
    expect(satzVorher(undefined, 11.2)).toBe(11.2);
    expect(satzVorher([{ rate: 9, prevRate: null, source: "start" }], 10)).toBe(10);
    expect(satzVorher([{ rate: 8, prevRate: null, source: "hand" }], 10)).toBe(10);
    expect(satzVorher(undefined, null)).toBeNull();
  });
});

describe("Satzbänder und Preisklassen", () => {
  it("Grenzen gehören zum oberen Band, 15 zum letzten", () => {
    expect(bandOf(2)?.id).toBe("2-4");
    expect(bandOf(3.9)?.id).toBe("2-4");
    expect(bandOf(4)?.id).toBe("4-6");
    expect(bandOf(12)?.id).toBe("12-15");
    expect(bandOf(15)?.id).toBe("12-15");
    expect(bandOf(1.9)).toBeNull();
    expect(bandOf(15.1)).toBeNull();
    expect(bandOf(null)).toBeNull();
  });
  it("Preisklassen", () => {
    expect(preisklasseOf(2.99)?.id).toBe("u3");
    expect(preisklasseOf(3)?.id).toBe("3-6");
    expect(preisklasseOf(11.99)?.id).toBe("6-12");
    expect(preisklasseOf(24.99)?.id).toBe("12-25");
    expect(preisklasseOf(25)?.id).toBe("25+");
    expect(preisklasseOf(null)).toBeNull();
    expect(PREISKLASSEN).toHaveLength(5);
  });
  it("Auswertung je Band: Mittelwerte, Klickrate, Conversion, Gebühr je Stück", () => {
    const rows = [
      z({ rate: 5, adImpressions: 100, adClicks: 5, adSold: 1, organicSold: 0, adRevenue: 10, adFees: 0.5 }),
      z({ rate: 5.5, adImpressions: 300, adClicks: 7, adSold: 1, organicSold: 2, adRevenue: 20, adFees: 1.5 }),
      z({ rate: 13, adImpressions: 50, adClicks: 1, adSold: 0, organicSold: 0, adRevenue: 0, adFees: 0 }),
      z({ rate: 5, adImpressions: 0 }),
    ];
    const a = auswertungNachSatz(rows);
    expect(a).toHaveLength(6);
    const b = a.find((x) => x.band.id === "4-6")!;
    expect(b.angebotWochen).toBe(2);
    expect(b.avgImpressions).toBe(200);
    expect(b.avgClicks).toBe(6);
    expect(b.klickrate).toBe(3);
    expect(b.avgSold).toBe(2);
    expect(b.conversion).toBeCloseTo((2 / 12) * 100);
    expect(b.tatsaechlich).toBeCloseTo((2 / 30) * 100);
    expect(b.gebuehrJeStueck).toBe(1);
    const hoch = a.find((x) => x.band.id === "12-15")!;
    expect(hoch.angebotWochen).toBe(1);
    expect(hoch.gebuehrJeStueck).toBeNull();
    expect(a.find((x) => x.band.id === "2-4")!.avgImpressions).toBeNull();
  });
  it("Preisklassen-Filter trennt billige und teure Karten", () => {
    const rows = [z({ rate: 5, price: 2 }), z({ rate: 5, price: 30 }), z({ rate: 5, price: null })];
    expect(auswertungNachSatz(rows, "u3").find((x) => x.band.id === "4-6")!.angebotWochen).toBe(1);
    expect(auswertungNachSatz(rows, "25+").find((x) => x.band.id === "4-6")!.angebotWochen).toBe(1);
    expect(auswertungNachSatz(rows).find((x) => x.band.id === "4-6")!.angebotWochen).toBe(3);
  });
});

describe("Wochenliste", () => {
  it("verlaufWoche und sumZeilen", () => {
    const s = sumZeilen([z({ adRevenue: 60, adFees: 6, rate: 10 }), z({ adRevenue: 40, adFees: 6, rate: 12 })]);
    expect(s).toMatchObject({ adImpressions: 200, adRevenue: 100, adFees: 12, rate: 10 });
    const w = verlaufWoche("2026-12-07", s, 9.4, 9);
    expect(w).toMatchObject({ key: "2026-12-07", tatsaechlich: 12, klickrate: 4, deltaKalk: 2.6, deltaVorher: 3 });
  });
});
