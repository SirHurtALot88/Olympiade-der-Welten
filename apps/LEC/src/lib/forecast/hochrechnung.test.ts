import { describe, expect, it } from "vitest";
import { monatsende, planAusVerlauf, saisonIndex, spanneFolgemonat } from "./hochrechnung";

const monatsListe = (n: number, u: (i: number) => number) => Array.from({ length: n }, (_, i) => ({ monat: `${2022 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`, u: u(i) }));

describe("Plan aus dem Verlauf", () => {
  it("gewichtet Ø3, Ø6 und Ø12 mit 0,5, 0,3 und 0,2", () => {
    const v = [...Array(6).fill(1000), ...Array(3).fill(2000), ...Array(3).fill(3000)];
    expect(planAusVerlauf(v)).toBeCloseTo(0.5 * 3000 + 0.3 * 2500 + 0.2 * 1750, 6);
  });

  it("rechnet bei weniger Monaten mit dem vorhandenen", () => {
    expect(planAusVerlauf([1000, 3000])).toBeCloseTo(2000, 6);
    expect(planAusVerlauf([])).toBe(0);
  });

  it("Saisonfaktor wirkt nur zum Gewicht, die Basis wird entsaisoniert", () => {
    const saison = Array(12).fill(1);
    saison[0] = 2;
    const v = Array(12).fill(1000);
    // Ziel Januar 2027: Faktor 1,25; nur im 12er-Fenster liegt ein Januar (Ø der Faktoren 1 + 0,25/12).
    const erwartet = 1000 * 1.25 * (0.5 + 0.3 + 0.2 / (1 + 0.25 / 12));
    expect(planAusVerlauf(v, { saison, zielMonat: "2027-01" })).toBeCloseTo(erwartet, 6);
    expect(planAusVerlauf(v, { saison, zielMonat: "2027-01", saisonGewicht: 0 })).toBeCloseTo(1000, 6);
  });
});

describe("Saisonindex", () => {
  it("ist auf Mittel 1 normiert und findet den starken Dezember", () => {
    const s = saisonIndex(monatsListe(36, (i) => (i % 12 === 11 ? 2000 : 1000)));
    expect(s.reduce((a, b) => a + b, 0) / 12).toBeCloseTo(1, 6);
    expect(s[11] / s[0]).toBeCloseTo(2, 6);
  });

  it("ist bei zu wenigen Daten überall 1", () => {
    expect(saisonIndex(monatsListe(18, (i) => 1000 + i * 100))).toEqual(Array(12).fill(1));
  });
});

describe("Monatsende", () => {
  const basis = { tageImMonat: 30, plan: 3000 };

  it("am 1. zählt fast nur der Plan", () => {
    const r = monatsende({ ...basis, istBisHeute: 100, tag: 1 });
    expect(r.mitte).toBeCloseTo(100 + 29 * ((1 / 16) * 100 + (15 / 16) * 100), 6);
    expect(r.tief).toBeCloseTo(r.mitte * 0.75, 6);
    expect(r.hoch).toBeCloseTo(r.mitte * 1.3, 6);
  });

  it("am 15. zählen Ist-Tempo und Plan je halb", () => {
    const r = monatsende({ ...basis, istBisHeute: 2000, tag: 15 });
    expect(r.mitte).toBeCloseTo(2000 + 15 * (0.5 * (2000 / 15) + 0.5 * 100), 6);
    expect(r.tief).toBeCloseTo(r.mitte * 0.92, 6);
    expect(r.hoch).toBeCloseTo(r.mitte * 1.18, 6);
  });

  it("am letzten Tag ist die Schätzung das Ist ohne Spanne", () => {
    for (const N of [28, 30, 31]) expect(monatsende({ istBisHeute: 2000, tag: N, tageImMonat: N, plan: 1000 })).toEqual({ mitte: 2000, tief: 2000, hoch: 2000 });
  });

  it("tief liegt nie unter dem schon gebuchten Ist", () => {
    // Nur mit fast ohne Resttempo erreichbar (kein Plan, sehr große Trägheit): mitte·(1+unten) läge unter dem Ist.
    const r = monatsende({ ...basis, istBisHeute: 2900, tag: 28, plan: 0, k: 1000 });
    expect(r.mitte * (1 - 0.016)).toBeLessThan(2900);
    expect(r.tief).toBe(2900);
  });

  it("interpoliert die Spanne zwischen den Stützstellen", () => {
    const r = monatsende({ ...basis, istBisHeute: 1000, tag: 3 });
    expect(r.tief / r.mitte - 1).toBeCloseTo(-0.175, 6);
    expect(r.hoch / r.mitte - 1).toBeCloseTo(0.215, 6);
  });

  it("Folgemonate: interpoliert, darüber konstant", () => {
    expect(spanneFolgemonat(1)).toEqual([-0.3, 0.35]);
    expect(spanneFolgemonat(2)[0]).toBeCloseTo(-0.35, 6);
    expect(spanneFolgemonat(2)[1]).toBeCloseTo(0.425, 6);
    expect(spanneFolgemonat(12)).toEqual([-0.45, 0.7]);
  });
});
