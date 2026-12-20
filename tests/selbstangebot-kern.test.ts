import { describe, expect, it } from "vitest";
import {
  SELBST_ANGEBOT,
  angebotsAbschlagFuer,
  bietetSichAn,
  einigungGelingt,
  einigungsChanceFuer,
  passungFuer,
  wartefensterFuer,
  wurfAus,
} from "@/lib/contracts/selbstangebot";

describe("Vertragslose bieten sich selbst an: Rechenkern", () => {
  it("je besser der Spieler, desto laenger wartet er (weich, ohne harten Deckel)", () => {
    expect(wartefensterFuer(5)).toBe(0);
    expect(wartefensterFuer(12)).toBe(0);
    const w = [15, 20, 30, 40, 60, 100].map(wartefensterFuer);
    for (let i = 1; i < w.length; i++) expect(w[i]!).toBeGreaterThanOrEqual(w[i - 1]!);
    expect(wartefensterFuer(30)).toBe(2);
    expect(wartefensterFuer(100)).toBeLessThanOrEqual(SELBST_ANGEBOT.wartenMax);
  });

  it("ein 30er wartet, bis ein Fenster vorbei ist und noch eins; ein Schwacher bietet sich gleich an", () => {
    expect(bietetSichAn({ marktwert: 30, fensterFrei: 1, gescheitert: 0 })).toBe(false);
    expect(bietetSichAn({ marktwert: 30, fensterFrei: 2, gescheitert: 0 })).toBe(true);
    expect(bietetSichAn({ marktwert: 8, fensterFrei: 1, gescheitert: 0 })).toBe(true);
  });

  it("nach einer gescheiterten Einigung wartet er ein Fenster weniger", () => {
    expect(bietetSichAn({ marktwert: 30, fensterFrei: 1, gescheitert: 1 })).toBe(true);
    expect(bietetSichAn({ marktwert: 30, fensterFrei: 1, gescheitert: 0 })).toBe(false);
  });

  it("Passung: Luecke im Kader passt, zu schwach fuer die Top 6 oder viel zu teuer oder zu hoher Anspruch nicht", () => {
    const basis = { marktwert: 30, sechsterMw: 30, kaderGroesse: 14, preisVerhaeltnis: 0.9, anspruch01: 0.5, prestige01: 0.5 };
    expect(passungFuer(basis)).toBeGreaterThan(SELBST_ANGEBOT.passungAb);
    expect(passungFuer({ ...basis, kaderGroesse: 10, sechsterMw: 90 })).toBeGreaterThan(0.9);
    expect(passungFuer({ ...basis, sechsterMw: 60 })).toBe(0);
    expect(passungFuer({ ...basis, preisVerhaeltnis: 1.4 })).toBe(0);
    expect(passungFuer({ ...basis, anspruch01: 0.95, prestige01: 0.3 })).toBe(0);
    expect(passungFuer({ ...basis, marktwert: 45 })).toBeGreaterThan(passungFuer(basis));
  });

  it("Einigungschance: hoch bei passender Forderung, faellt weich mit Ueberhang, Reiz und Geldsinn, nie 0 oder 1", () => {
    const gut = einigungsChanceFuer({ preisVerhaeltnis: 0.7, reiz: 0, geldSinn: 0.5 });
    expect(gut).toBeCloseTo(SELBST_ANGEBOT.einigungBasis, 6);
    expect(einigungsChanceFuer({ preisVerhaeltnis: 1, reiz: 0, geldSinn: 0.5 })).toBeLessThan(gut);
    expect(einigungsChanceFuer({ preisVerhaeltnis: 1, reiz: 0.3, geldSinn: 0.5 })).toBeLessThan(einigungsChanceFuer({ preisVerhaeltnis: 1, reiz: 0, geldSinn: 0.5 }));
    expect(einigungsChanceFuer({ preisVerhaeltnis: 1, reiz: 0, geldSinn: 1 })).toBeLessThan(einigungsChanceFuer({ preisVerhaeltnis: 1, reiz: 0, geldSinn: 0 }));
    const schlecht = einigungsChanceFuer({ preisVerhaeltnis: 3, reiz: 0.5, geldSinn: 1 });
    expect(schlecht).toBeGreaterThan(0);
    expect(schlecht).toBeLessThan(0.05);
  });

  it("der Wurf ist deterministisch und gleichverteilt genug", () => {
    expect(wurfAus("a")).toBe(wurfAus("a"));
    expect(wurfAus("a")).not.toBe(wurfAus("b"));
    let unter = 0;
    for (let i = 0; i < 4000; i++) if (wurfAus(`s:${i}`) < 0.3) unter++;
    expect(unter / 4000).toBeGreaterThan(0.26);
    expect(unter / 4000).toBeLessThan(0.34);
    expect(einigungGelingt(1, "x")).toBe(true);
    expect(einigungGelingt(0, "x")).toBe(false);
  });

  it("Abschlag: nie ueber 1", () => {
    expect(angebotsAbschlagFuer(10, 8)).toBeCloseTo(0.8, 8);
    expect(angebotsAbschlagFuer(10, 12)).toBe(1);
    expect(angebotsAbschlagFuer(0, 5)).toBe(1);
  });
});
