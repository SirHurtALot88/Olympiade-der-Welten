import { describe, expect, it, vi } from "vitest";

import { ECHT_ODER_SCHALTER, fuehreBenchmarkAus, gini, ladeSpielerliste } from "../scripts/wirtschafts-benchmark/modell";

// Kurzversion des Wirtschafts-Benchmarks (Chris, 20.12.): 3 Saisons, 200 Klubs, ein paar Sekunden. Der Test hält das Skript lauffähig, wenn
// sich ein Regelmodul in lib/ ändert (er läuft über den Modulgraph mit). Regel: docs/regeln/wirtschafts-benchmark.md.
// ZEITGRENZE (22.12.): die Faelle rechnen reine Simulation, die groessten brauchen allein rund 11 s. Auf einem CI-Runner,
// auf dem andere Testdateien mitlaufen, riss der Standard von 20 s ("Generationen" auf main).
vi.setConfig({ testTimeout: 90_000 });

const roh = ladeSpielerliste();
const lauf = (extra = {}) => fuehreBenchmarkAus({ saisons: 3, seed: 5, ...extra }, roh);

describe("Wirtschafts-Benchmark (Kurzversion, 3 Saisons)", () => {
  const e = lauf();

  it("rechnet 200 Klubs in zehn Ligen und liefert endliche Kennzahlen", () => {
    expect(e.zeilen).toHaveLength(3);
    for (const z of e.zeilen) {
      expect(Object.keys(z.ligen)).toHaveLength(10);
      for (const wert of [z.kasseSumme, z.mwMittel, z.gehaltMittel, z.kasseGini, z.top100Gini, z.laufzeitNeu, z.kaderMittel]) expect(Number.isFinite(wert)).toBe(true);
      expect(z.wechsel.gesamt).toBeGreaterThan(0);
    }
  });

  it("jede Kassenveränderung ist gebucht (geschlossenes Geldsystem)", () => {
    for (const z of e.zeilen) expect(Math.abs(z.rest)).toBeLessThan(1e-6);
  });

  it("Kader bleiben zwischen 10 und 16 und die Top-100 liegen bei Klubs", () => {
    for (const z of e.zeilen) {
      expect(z.kaderMin).toBeGreaterThanOrEqual(10);
      expect(z.kaderMax).toBeLessThanOrEqual(16);
      expect(Object.values(z.top100JeKontinent).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(100);
    }
  });

  it("gleicher Seed gibt gleiche Zahlen", () => {
    const a = lauf({ seed: 9 });
    const b = lauf({ seed: 9 });
    expect(a.zeilen.map((z) => z.kasseSumme)).toEqual(b.zeilen.map((z) => z.kasseSumme));
  });

  it("die Schalter wirken: ohne Alter bleibt das Rating-Mittel stabiler als mit Alter", () => {
    const mit = lauf({ saisons: 6 });
    const ohne = lauf({ saisons: 6, alter: false });
    const drift = (x: typeof mit) => Math.abs(x.zeilen[5]!.ratingMittel - x.zeilen[0]!.ratingMittel);
    expect(drift(mit)).toBeGreaterThan(drift(ohne));
  });

  it("Standard bringt kein Geld aus dem Nichts; Pool-Erlös 0,36 und Vertragsende-Verkaufswert schon, und das Buch stimmt weiter", () => {
    expect(e.zeilen.every((z) => z.geldAusNichts === 0)).toBe(true);
    const alt = lauf({ poolErloes: 0.36, vertragsendeErloes: "vk", ersetzenListe: false, sponsorAusland: null });
    expect(alt.zeilen[0]!.geldAusNichts).toBeGreaterThan(0);
    expect(alt.zeilen[0]!.poolAbgaben.rueckfederung + alt.zeilen[0]!.poolAbgaben.ersetzt).toBeGreaterThan(0);
    for (const z of alt.zeilen) expect(Math.abs(z.rest)).toBeLessThan(1e-6);
  });

  it("Zinsen: Guthabenzins und Leitzins laufen mit, das Buch stimmt mit und ohne", () => {
    const alt = lauf({ zinsen: false });
    for (const z of alt.zeilen) expect(Math.abs(z.rest)).toBeLessThan(1e-6);
    expect(alt.zeilen.map((z) => z.kasseSumme)).not.toEqual(e.zeilen.map((z) => z.kasseSumme));
  });

  it("Weltfaktor: Würfel wie im Spiel, wirkt auf die Einnahmen, das Buch stimmt, ohne Faktor ist er 1", () => {
    const w = lauf({ saisons: 6, weltfaktor: "spiel" });
    for (const z of w.zeilen) {
      expect(z.weltFaktor).toBeGreaterThanOrEqual(0.82);
      expect(z.weltFaktor).toBeLessThanOrEqual(1.24);
      expect(Math.abs(z.rest)).toBeLessThan(1e-6);
    }
    expect(new Set(w.zeilen.map((z) => z.weltFaktor)).size).toBeGreaterThan(2);
    expect(lauf({ weltfaktor: "aus" }).zeilen.every((z) => z.weltFaktor === 1)).toBe(true);
    // feste Folge: Einnahmen folgen dem Faktor (0,8 gegen 1,0), Geld kommt nie aus dem Nichts
    const krise = lauf({ saisons: 4, weltfaktor: "1,0.8,1,1" });
    expect(krise.zeilen.map((z) => z.weltFaktor)).toEqual([1, 0.8, 1, 1]);
    const q = (i: number) => krise.zeilen[i]!.buchung.einn / krise.zeilen[i]!.buchung.einnBasis;
    expect(q(1)).toBeLessThan(0.88);
    expect(q(1)).toBeGreaterThan(0.75);
    expect(Math.abs(q(0) - 1)).toBeLessThan(0.04);
    for (const z of krise.zeilen) expect(Math.abs(z.rest)).toBeLessThan(1e-6);
  });

  it("Angriff und Börsen-Faktor laufen und halten das Geld zusammen", () => {
    const a = lauf({ saisons: 5, weltfaktor: "boerse", angriff: { ab: 0.6, anteil: 0.2, schwelle: 2.5, sonst: 0.05 } });
    for (const z of a.zeilen) expect(Math.abs(z.rest)).toBeLessThan(1e-6);
    expect(a.zeilen.some((z) => Object.values(z.ligen).some((l) => l.angriffGeld > 0))).toBe(true);
  });

  it("Welt-Börse: der Faktor wirkt auf das Cash (Einnahmen), nicht auf die Marktwerte (Vermögen wandert deutlich weniger als der Faktor), Zuschauer 0,5 und Marketing 2,0 runter/1,0 hoch", () => {
    const jahr = (F: number, extra: object = {}) => {
      const e = lauf({ saisons: 5, seed: 2, weltfaktor: `1,1,1,1,${F},1,1`, ...extra });
      const v = (z: (typeof e.zeilen)[number]) => z.vermoegen.vorSprung - z.vermoegen.anlagen;
      return { aenderung: v(e.zeilen[4]!) / v(e.zeilen[3]!) - 1, index: e.zeilen[4]!.marktIndex, rest: e.zeilen.map((z) => Math.abs(z.rest)) };
    };
    const schlecht = jahr(0.82);
    const gut = jahr(1.24);
    expect(schlecht.aenderung).toBeLessThan(-0.06);
    expect(schlecht.aenderung).toBeGreaterThan(-0.18);
    expect(gut.aenderung).toBeGreaterThan(0.02);
    expect(gut.aenderung).toBeLessThan(0.14);
    // Marktwerte folgen dem Faktor nicht: der Marktindex bleibt 1
    expect(schlecht.index).toBe(1);
    expect(gut.index).toBe(1);
    for (const r of [...schlecht.rest, ...gut.rest]) expect(r).toBeLessThan(1e-6);
    // Versuch mit folgenden Marktwerten (Elastizität 0,5/1) bewegt das Vermögen viel stärker
    const versuch = jahr(0.82, { markt: { runter: 0.5, hoch: 1 } });
    expect(versuch.aenderung).toBeLessThan(schlecht.aenderung - 0.04);
    // Fans und Marketing voll (neu) statt 0,7 (alt) verstärken den Ausschlag
    const alt = jahr(0.82, { fansElast: 0.7, fansTeil: null });
    expect(schlecht.aenderung).toBeLessThan(alt.aenderung);
  });

  it("Generationen (neu7): nach 14 Saisons liegt die Reife der Spieler und das Rating-Mittel über neu6, der Start kommt aus dem Abbild", () => {
    const neu6 = lauf({ saisons: 14, entwicklung: "neu6" });
    const neu7 = lauf({ saisons: 14, entwicklung: "neu7" });
    const z6 = neu6.zeilen[13]!;
    const z7 = neu7.zeilen[13]!;
    expect(z7.ratingMittel).toBeGreaterThan(z6.ratingMittel);
    expect(z7.entw.reife[3]!).toBeGreaterThan(z6.entw.reife[3]!);
    for (const z of neu7.zeilen) expect(Math.abs(z.rest)).toBeLessThan(1e-6);
    // Start "abbild": junge Spieler haben im echten Spiel eine grosse Luecke zum Potenzial (Reife 18 bis 20 deutlich unter der der Aelteren)
    const start = neu7.zeilen[0]!.entw.reife;
    expect(start[0]!).toBeLessThan(start[3]!);
    const liste = lauf({ saisons: 1, start: "liste" }).zeilen[0]!.entw.reife;
    expect(Math.abs(liste[0]! - liste[3]!)).toBeLessThan(Math.abs(start[0]! - start[3]!));
    // Zwei Laeufe ueber 14 Saisons: allein 8 s, in einer vollen CI-Scheibe ueber 20 s (22.12.).
  }, 60_000);

  it("Gini: gleich verteilt = 0, alles bei einem = fast 1", () => {
    expect(gini([5, 5, 5, 5])).toBeCloseTo(0, 6);
    expect(gini([0, 0, 0, 10])).toBeGreaterThan(0.7);
  });

  it("die Liste Echt/Schalter nennt jedes echte Regelmodul mit Pfad", () => {
    for (const z of ECHT_ODER_SCHALTER.filter((x) => x.art === "echt")) expect(z.quelle).toMatch(/lib\/|data\//);
  });
});
