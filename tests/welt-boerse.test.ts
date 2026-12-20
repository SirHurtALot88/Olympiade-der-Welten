import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { advanceSeasonEconomyFactorWindow, getSeasonEconomyFactorWindow } from "@/lib/season/season-economy-factors";
import { BOERSE, MARKT_ELASTIZITAET, boerseErwartung, boerseSchritt, marktIndexNach } from "@/lib/season/welt-boerse";

function zufall(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe("Welt-Börse: Würfel", () => {
  it("bleibt in den Grenzen, ist reproduzierbar und hat den Langzeit-Mittelwert (leichte Inflation)", () => {
    const u = zufall(7);
    let f = 1;
    const xs: number[] = [];
    for (let i = 0; i < 20000; i += 1) {
      f = boerseSchritt(f, u);
      xs.push(f);
    }
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(BOERSE.min);
    expect(Math.max(...xs)).toBeLessThanOrEqual(BOERSE.max);
    const mittel = xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mittel).toBeGreaterThan(BOERSE.mittel - 0.02);
    expect(mittel).toBeLessThan(BOERSE.mittel + 0.02);
    expect(boerseSchritt(1, zufall(3))).toBe(boerseSchritt(1, zufall(3)));
  });

  it("der Faktor bleibt eine Weile: nach einem Tiefstand ist der nächste im Mittel tiefer als nach einem Hochstand", () => {
    const nachTief = Array.from({ length: 400 }, (_, i) => boerseSchritt(0.8, zufall(i + 1)));
    const nachHoch = Array.from({ length: 400 }, (_, i) => boerseSchritt(1.2, zufall(i + 1)));
    const m = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(m(nachTief)).toBeLessThan(m(nachHoch) - 0.1);
  });

  it("Prognose: strebt gegen den Mittelwert, ist nach einem Einbruch höher als der Einbruch", () => {
    expect(boerseErwartung(0.8, 1)).toBeGreaterThan(0.8);
    expect(boerseErwartung(0.8, 4)).toBeGreaterThan(boerseErwartung(0.8, 1));
    expect(Math.abs(boerseErwartung(1.3, 12) - BOERSE.mittel)).toBeLessThan(0.01);
  });
});

describe("Welt-Börse: Marktindex (nur Versuch im Benchmark)", () => {
  it("im Spiel aus (Marktwerte folgen dem Faktor nicht); mit Elastizität rechnet der Versuch wie beschrieben", () => {
    expect(MARKT_ELASTIZITAET).toEqual({ runter: 0, hoch: 0 });
    expect(marktIndexNach(1, 1.24)).toBe(1);
    expect(marktIndexNach(1, 0.8)).toBe(1);
    const versuch = { runter: 0.5, hoch: 1 };
    expect(marktIndexNach(1, 1, versuch)).toBe(1);
    expect(marktIndexNach(1, 1.24, versuch)).toBeCloseTo(1.24, 6);
    expect(marktIndexNach(1, 0.9, versuch)).toBeCloseTo(0.95, 6);
    expect(marktIndexNach(1, Number.NaN, versuch)).toBe(1);
  });
});

describe("Welt-Börse: Faktor-Fenster", () => {
  it("zwei feste Horizonte, drei Prognose-Horizonte, reproduzierbar", () => {
    const w = getSeasonEconomyFactorWindow({ saveId: "s", seasonId: "season-1", boerse: true });
    expect(w.map((r) => r.source)).toEqual(["rolled", "rolled", "prognose", "prognose", "prognose"]);
    expect(w.every((r) => r.factor >= BOERSE.min && r.factor <= BOERSE.max)).toBe(true);
    expect(getSeasonEconomyFactorWindow({ saveId: "s", seasonId: "season-1", boerse: true }).map((r) => r.factor)).toEqual(w.map((r) => r.factor));
    // ohne die Regel bleibt es der alte Würfel
    const alt = getSeasonEconomyFactorWindow({ saveId: "s", seasonId: "season-1" });
    expect(alt.some((r) => r.source === "prognose")).toBe(false);
  });

  it("Saisonwechsel: das neue Aktuell ist das alte +1, die neue +1 ist dieselbe wie in der Kette ab Saison 1", () => {
    const w1 = getSeasonEconomyFactorWindow({ saveId: "s", seasonId: "season-1", boerse: true });
    const adv = advanceSeasonEconomyFactorWindow({ saveId: "s", fromSeasonId: "season-1", toSeasonId: "season-2", seasonState: { seasonEconomyFactors: w1 }, boerse: true });
    expect(adv.nextWindow[0]!.factor).toBe(w1[1]!.factor);
    expect(adv.nextWindow.map((r) => r.source)).toEqual(["rolled", "rolled", "prognose", "prognose", "prognose"]);
    const frisch = getSeasonEconomyFactorWindow({ saveId: "s", seasonId: "season-2", boerse: true });
    expect(adv.nextWindow.map((r) => r.factor)).toEqual(frisch.map((r) => r.factor));
  });

  it("Ausblick unscharf: Horizonte ab +2 verraten nicht den echten Faktor der Saison", () => {
    // Fortgeschrieben über zehn Saisons: die Prognose von +2 weicht von dem später wirklich gewürfelten Faktor ab.
    let w = getSeasonEconomyFactorWindow({ saveId: "unscharf", seasonId: "season-1", boerse: true });
    let abweichungen = 0;
    for (let n = 2; n <= 11; n += 1) {
      const prognoseFuerNaechsteNach = w[2]!.factor;
      const adv = advanceSeasonEconomyFactorWindow({ saveId: "unscharf", fromSeasonId: `season-${n - 1}`, toSeasonId: `season-${n}`, seasonState: { seasonEconomyFactors: w }, boerse: true });
      w = adv.nextWindow;
      if (Math.abs(w[1]!.factor - prognoseFuerNaechsteNach) >= 0.02) abweichungen += 1;
    }
    expect(abweichungen).toBeGreaterThanOrEqual(5);
  });
});
