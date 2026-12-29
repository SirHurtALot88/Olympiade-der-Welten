import { describe, expect, it } from "vitest";

import { bereichSatz } from "@/lib/foundation/potenzial-tendenz-text";
import { baueStaerkePotenzial } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { bewegungJeBereich, POTENZIAL_BEREICHE, verschiebeNachBereich, zieheVerteilung } from "@/lib/progression/potenzial-unsicher-modell";

const ATTRIBUTE = Object.values(POTENZIAL_BEREICHE).flat();
const alle = (wert: number) => Object.fromEntries(ATTRIBUTE.map((a) => [a, wert])) as Record<string, number>;
const summe = (d: object) => Object.values(d as Record<string, number>).reduce((s, x) => s + x, 0);
const MEN = { pow: 0.4, spe: 0.4, men: 2.8, soc: 0.4 };

describe("potenzial-unsicher: Verteilung auf die Bereiche", () => {
  it("Ziehung: fest je Saat, Mittel 1", () => {
    for (let i = 0; i < 200; i += 1) {
      const v = zieheVerteilung(`s:${i}`);
      expect(v).toEqual(zieheVerteilung(`s:${i}`));
      expect(summe(v)).toBeCloseTo(4, 8);
    }
  });

  it("ohne Verteilung gleichmaessig; mit Verteilung dieselbe Summe, je Bereich verschieden", () => {
    expect(verschiebeNachBereich(alle(70), -10, alle(40), undefined)).toEqual(alle(60));
    const v = verschiebeNachBereich(alle(70), -10, alle(40), MEN) as Record<string, number>;
    expect(summe(v)).toBe(12 * 60);
    expect([v.power, v.intelligence]).toEqual([66, 42]);
  });

  it("Grenzen: nie unter heute, nie ueber 99, Abgeschnittenes geht auf andere Bereiche", () => {
    for (const [abstand, start, heute] of [[-20, 70, 50], [20, 75, 40], [-30, 60, 55], [40, 80, 40]] as const) {
      for (let i = 0; i < 50; i += 1) {
        const gleich = verschiebeNachBereich(alle(start), abstand, alle(heute), undefined);
        const v = verschiebeNachBereich(alle(start), abstand, alle(heute), zieheVerteilung(`g:${i}`));
        expect(summe(v)).toBe(summe(gleich));
        expect(Object.values(v).every((x) => x! >= heute && x! <= 99)).toBe(true);
      }
    }
  });

  it("in Schritten (Schaetzung, dann wahrer Rest) wie in einem Zug", () => {
    for (let i = 0; i < 50; i += 1) {
      const verteilung = zieheVerteilung(`z:${i}`);
      const zwei = verschiebeNachBereich(verschiebeNachBereich(alle(60), -3, alle(20), verteilung), -5, alle(20), verteilung) as Record<string, number>;
      const eins = verschiebeNachBereich(alle(60), -8, alle(20), verteilung) as Record<string, number>;
      expect(summe(zwei)).toBe(summe(eins));
      for (const a of ATTRIBUTE) expect(Math.abs(zwei[a]! - eins[a]!)).toBeLessThanOrEqual(1);
    }
  });

  it("Potenzial-Tafel: die Achsen-Zeilen bewegen sich je Bereich verschieden", () => {
    const tafel = (decken: Record<string, number>) =>
      baueStaerkePotenzial(alle(40), ATTRIBUTE.map((a) => ({ attribute: a, current: 40, ceiling: decken[a]!, ceilingMin: null, ceilingMax: null, ceilingRevealed: true })), null, { von: 55, bis: 55 }).bereiche;
    const neu = verschiebeNachBereich(alle(70), -8, alle(40), MEN) as Record<string, number>;
    const [pow, , men] = tafel(neu);
    expect(men!.max!).toBeLessThan(pow!.max! - 5);
    expect(bewegungJeBereich(alle(70), neu, alle(40))).toEqual({ pow: -3, spe: -3, men: -23, soc: -3 });
  });

  it("Bereichs-Satz aus der Schaetz-Bewegung, ohne Zahlen", () => {
    expect(bereichSatz({ pow: 0, spe: -1, men: -9, soc: -1 })).toBe("MEN fällt ab, POW hält.");
    expect(bereichSatz({ pow: 4, spe: 0, men: -6, soc: 0 })).toBe("MEN fällt ab, POW legt zu.");
    expect(bereichSatz({ pow: -5, spe: -5, men: -4, soc: -5 })).toBeNull();
    expect(bereichSatz({ pow: 1, spe: 0, men: -1, soc: 0 })).toBeNull();
    expect(bereichSatz(undefined)).toBeNull();
  });
});
