import { describe, expect, it } from "vitest";
import { haerteWirkung, wachstumsZiel, WACHSTUMS_HAERTE, WACHSTUMS_KURVE } from "@/lib/training/wachstums-kurve";

const neutral = { zielPlus: 0, tempoFaktor: 1 };

describe("Trainingshaerte auf der Wachstumskurve", () => {
  it("mittel ist immer neutral, muede macht jede Haerte neutral", () => {
    expect(haerteWirkung({ modus: "mittel", muede: false, quote: 0.9 })).toEqual(neutral);
    expect(haerteWirkung({ modus: "hart", muede: true, quote: 0.9 })).toEqual(neutral);
    expect(haerteWirkung({ modus: "leicht", muede: true, quote: 0.9 })).toEqual(neutral);
  });

  it("hart hebt, leicht senkt; leicht trifft Spieler ohne Einsaetze nicht", () => {
    expect(haerteWirkung({ modus: "hart", muede: false, quote: 0 }).zielPlus).toBe(WACHSTUMS_HAERTE.ziel.hart);
    expect(haerteWirkung({ modus: "leicht", muede: false, quote: 0.9 }).zielPlus).toBe(WACHSTUMS_HAERTE.ziel.leicht);
    expect(haerteWirkung({ modus: "leicht", muede: false, quote: 0 })).toEqual({ zielPlus: 0, tempoFaktor: 1 });
  });

  it("hart bringt auf der Kurve mehr, ueber der absoluten Grenze aber nichts", () => {
    const hart = haerteWirkung({ modus: "hart", muede: false, quote: 0.9 });
    const basis = { schnitt: 70, grund: 75, talent: "wunder", potenzial: 99, alter: 20, quote: 0.9, skala: 1 };
    const ohne = wachstumsZiel(basis);
    const mit = wachstumsZiel({ ...basis, haerte: hart });
    expect(mit.anteil).toBeGreaterThanOrEqual(ohne.anteil);
    expect(mit.tempo).toBeGreaterThan(ohne.tempo);
    expect(wachstumsZiel({ ...basis, schnitt: WACHSTUMS_KURVE.absolut, haerte: hart }).platz).toBe(0);
  });
});
