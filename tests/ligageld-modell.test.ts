import { describe, expect, it } from "vitest";
import { LIGAGELD, ligageldGesamt, ligageldMitte, ligageldPreisgeld, ligageldSockel, preisgeldGewicht } from "@/lib/sponsors/ligageld-modell";

describe("ligageld-modell: Rechnung", () => {
  it("Gewichte: linear, Mittel 1, Platz 1 doppelt, letzter Platz null", () => {
    for (const n of [16, 20, 32]) {
      const w = Array.from({ length: n }, (_, i) => preisgeldGewicht(i + 1, n));
      expect(w[0]).toBeCloseTo(2, 9);
      expect(w[n - 1]).toBeCloseTo(0, 9);
      expect(w.reduce((a, b) => a + b, 0) / n).toBeCloseTo(1, 9);
    }
    expect(preisgeldGewicht(1, 1)).toBe(1);
  });

  it("Platz 1 = 3 x Platz 20 (Sockel und Preisgeld zusammen), Liga 2 = Haelfte von Liga 1", () => {
    const l1 = ligageldMitte({ liga: 1, n1: 20, n2: 20, faktor: 1 });
    const l2 = ligageldMitte({ liga: 2, n1: 20, n2: 20, faktor: 1 });
    expect(l2).toBeCloseTo(l1 / 2, 9);
    expect(ligageldGesamt(l1, 1, 20) / ligageldGesamt(l1, 20, 20)).toBeCloseTo(3, 1);
    expect(ligageldSockel(l1)).toBeCloseTo(l1 * LIGAGELD.sockelAnteil, 1);
  });

  it("Geld im Spiel: Summe je Klub gleich, ob 20/20, 16/16 oder 32/8", () => {
    for (const [n1, n2] of [[20, 20], [16, 16], [32, 8]] as const) {
      const summe = n1 * ligageldMitte({ liga: 1, n1, n2, faktor: 1 }) + n2 * ligageldMitte({ liga: 2, n1, n2, faktor: 1 });
      expect(summe / (n1 + n2)).toBeCloseTo(LIGAGELD.summeJeKlub, 9);
    }
  });

  it("Summe des Preisgelds einer Liga = Preisgeld-Anteil x Mitte x Klubzahl (bis auf Rundung)", () => {
    const m = ligageldMitte({ liga: 1, n1: 20, n2: 20, faktor: 1 });
    let s = 0;
    for (let p = 1; p <= 20; p += 1) s += ligageldPreisgeld(m, p, 20);
    expect(s).toBeCloseTo((1 - LIGAGELD.sockelAnteil) * m * 20, 0);
  });

  it("folgt Weltfaktor und Geldkraft, nicht den Gehaeltern", () => {
    const eins = ligageldMitte({ liga: 1, n1: 20, n2: 20, faktor: 1 });
    expect(ligageldMitte({ liga: 1, n1: 20, n2: 20, faktor: 0.82 })).toBeCloseTo(eins * 0.82, 9);
    expect(ligageldMitte({ liga: 1, n1: 20, n2: 20, faktor: 1, geldkraft: 1.7 })).toBeCloseTo(eins * 1.7, 9);
    expect(ligageldMitte({ liga: 1, n1: 0, n2: 0, faktor: 1 })).toBe(0);
    expect(ligageldMitte({ liga: 1, n1: 20, n2: 20, faktor: Number.NaN })).toBeCloseTo(eins, 9);
  });

  it("kein Fallschirm: der letzte Platz der Liga 1 bekommt mehr als der erste der Liga 2 nicht automatisch, aber Liga-1-Sockel allein ist doppelt so hoch wie der Liga-2-Sockel", () => {
    const l1 = ligageldMitte({ liga: 1, n1: 20, n2: 20, faktor: 1 });
    const l2 = ligageldMitte({ liga: 2, n1: 20, n2: 20, faktor: 1 });
    expect(ligageldSockel(l1)).toBeCloseTo(2 * ligageldSockel(l2), 0);
  });
});
