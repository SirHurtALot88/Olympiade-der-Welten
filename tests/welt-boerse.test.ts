import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { advanceSeasonEconomyFactorWindow, getSeasonEconomyFactorWindow } from "@/lib/season/season-economy-factors";
import { BOERSE, MARKT_ELASTIZITAET, boerseErwartung, boerseSchritt, marktIndexNach } from "@/lib/season/welt-boerse";
import { marktIndexFuerSaisonende, weltMarktFuer, weltMarktNachSaisonwechsel } from "@/lib/season/welt-markt";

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

describe("Welt-Börse: Marktindex", () => {
  it("0,9 senkt die Marktwerte weicher als 10 %, 1,24 hebt sie um 24 %, 1 lässt sie stehen", () => {
    expect(marktIndexNach(1, 1)).toBe(1);
    expect(marktIndexNach(1, 1.24)).toBeCloseTo(1 + MARKT_ELASTIZITAET.hoch * 0.24, 6);
    expect(marktIndexNach(1, 0.9)).toBeCloseTo(1 - MARKT_ELASTIZITAET.runter * 0.1, 6);
    expect(marktIndexNach(2, 0.82)).toBeLessThan(2);
    expect(marktIndexNach(1, Number.NaN)).toBe(1);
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

describe("Welt-Markt im Spielstand", () => {
  const ENV = "OLY_WELT_BOERSE";
  let gemerkt: string | undefined;
  beforeEach(() => {
    gemerkt = process.env[ENV];
    delete process.env[ENV];
  });
  afterEach(() => {
    if (gemerkt === undefined) delete process.env[ENV];
    else process.env[ENV] = gemerkt;
  });

  const fenster = (f0: number, f1: number) => [
    { horizonIndex: 0, factor: f0 },
    { horizonIndex: 1, factor: f1 },
  ];
  const spiel = (f1: number, weltMarkt?: { seasonId: string; index: number; naechster: number }) =>
    ({
      season: { id: "season-4" },
      seasonState: { seasonEconomyFactors: fenster(1, f1) as never, weltMarkt },
    }) as never;

  it("ohne gespeicherten Markt beginnt der Index bei 1, die Marktwerte am Saisonende folgen dem Faktor der Folgesaison", () => {
    expect(weltMarktFuer(spiel(0.8))).toEqual({ seasonId: "season-4", index: 1, naechster: marktIndexNach(1, 0.8) });
    expect(marktIndexFuerSaisonende(spiel(1.24))).toBeCloseTo(1.24, 6);
  });

  it("ein gespeicherter Markt der laufenden Saison gilt, ein veralteter wird ignoriert", () => {
    expect(marktIndexFuerSaisonende(spiel(0.8, { seasonId: "season-4", index: 1.3, naechster: 1.2 }))).toBe(1.2);
    expect(marktIndexFuerSaisonende(spiel(1, { seasonId: "season-3", index: 1.3, naechster: 1.2 }))).toBe(1);
  });

  it("Saisonwechsel schreibt den Index fort; mit Rückweg alt gibt es keinen Markt und keine Skalierung", () => {
    const gs = spiel(0.9, { seasonId: "season-4", index: 1.1, naechster: 1.05 });
    const neu = weltMarktNachSaisonwechsel(gs, "season-5", fenster(0.9, 1.1));
    expect(neu).toEqual({ seasonId: "season-5", index: 1.05, naechster: marktIndexNach(1.05, 1.1) });
    process.env[ENV] = "alt";
    expect(weltMarktNachSaisonwechsel(gs, "season-5", fenster(0.9, 1.1))).toBeNull();
    expect(marktIndexFuerSaisonende(gs)).toBe(1);
  });
});
