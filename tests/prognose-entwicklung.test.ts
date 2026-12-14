import { describe, expect, it } from "vitest";

import {
  REGELN,
  bremseMinus,
  eicheGrundstaerke,
  kennzahlen,
  laufeSaison,
  perzentil,
  prognostiziere,
  schwungMinus,
  type MessZeile,
} from "../scripts/prognose-entwicklung-modell";

/** Kleine künstliche Liga: Training und Abbau fest, negative Leistung wächst mit dem Index. */
function liga(n = 80): MessZeile[] {
  return Array.from({ length: n }, (_, i) => ({ sumZ: 6 + (i % 7), sumPPlus: 3 + (i % 5), sumA: 8 + (i % 4), sumPMinus: -(2 + (i % 20) * 1.5) }));
}

describe("Prognose Entwicklung (Rechenmodell)", () => {
  it("Eichung trifft die gemessene negative Leistung unter der Messregel", () => {
    for (const z of liga()) {
      const b = eicheGrundstaerke(z, REGELN.neu4!);
      const e = laufeSaison(b, z, REGELN.neu4!);
      expect(e.leistungMinus).toBeCloseTo(z.sumPMinus, 3);
    }
  });

  it("Schwung nur im Minus, Bremse nur ab ihrem Start", () => {
    expect(schwungMinus(5, REGELN.neu4!)).toBe(1);
    expect(schwungMinus(-20, REGELN.neu4!)).toBeGreaterThan(1);
    expect(schwungMinus(-20, REGELN.neu5!)).toBe(1);
    expect(bremseMinus(-9, REGELN.neu5!)).toBe(1);
    expect(bremseMinus(-16, REGELN.neu5!)).toBe(0);
    expect(bremseMinus(-13, REGELN.neu5!)).toBeGreaterThan(0);
    expect(bremseMinus(-13, REGELN.neu5!)).toBeLessThan(1);
    expect(bremseMinus(-30, REGELN.neu4!)).toBe(1);
  });

  it("neu5 verkürzt den negativen Rand und hebt das Liga-Mittel gegenüber neu4", () => {
    const z = liga();
    const alt = prognostiziere(z, REGELN.neu4!, REGELN.neu4!);
    const neu = prognostiziere(z, REGELN.neu4!, REGELN.neu5!);
    expect(neu.minimum).toBeGreaterThanOrEqual(alt.minimum);
    expect(neu.anteilUnterMinus15).toBeLessThanOrEqual(alt.anteilUnterMinus15);
    expect(neu.mittel).toBeGreaterThan(alt.mittel);
    expect(neu.training).toBeCloseTo(alt.training, 9);
    expect(neu.leistungPlus).toBeCloseTo(alt.leistungPlus, 9);
  });

  it("Aufteilung stimmt: Netto = Training + L+ + L- - Abbau je Mittel", () => {
    const k = prognostiziere(liga(), REGELN.neu4!, REGELN.neu5!);
    expect(k.mittel).toBeCloseTo(k.training + k.leistungPlus + k.leistungMinus - k.abbau, 6);
  });

  it("Kennzahlen und Perzentil", () => {
    expect(perzentil([1, 2, 3, 4, 5], 0.5)).toBe(3);
    const k = kennzahlen([-20, -10, 0, 10, 25].map((netto) => ({ netto, training: 0, leistungPlus: 0, leistungMinus: 0, abbau: 0 })));
    expect(k.anteilUnterMinus15).toBe(20);
    expect(k.anteilUeberPlus20).toBe(20);
    expect(k.minimum).toBe(-20);
  });
});
