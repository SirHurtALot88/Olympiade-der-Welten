import { describe, expect, it } from "vitest";
import { berechneSets, TAG_MS } from "./setAuswertung";

const now = Date.UTC(2026, 11, 27);
const tag = (n: number) => now - n * TAG_MS;

describe("berechneSets", () => {
  const arts = [
    { id: "a", set: "TEST", name: "A", stock: 2, startMs: tag(100) },
    { id: "b", set: "TEST", name: "B", stock: 0, startMs: tag(100) },
  ];
  const verk = [
    { articleId: "a", soldAt: tag(95), qty: 1, unitPrice: 30 },
    { articleId: "b", soldAt: tag(10), qty: 2, unitPrice: 3 },
  ];
  it("rechnet Fenster, Klassen und Tage online", () => {
    const [z] = berechneSets(arts, verk, { TEST: { release: "2026-09-01", displays: 2, preis: 10 } }, now, undefined, 1);
    expect(z.tageOnline).toBe(100);
    expect(z.umsatz).toBe(36);
    expect(z.fenster[4].umsatz).toBe(30);
    expect(z.fenster[4].voll).toBe(true);
    expect(z.fenster[12].umsatz).toBe(30);
    expect(z.klassen.u5.stueck).toBe(2);
    expect(z.klassen.o20.umsatz).toBe(30);
    expect(z.einsatz).toBe(20);
    expect(z.einsatzIstAnnahme).toBe(false);
    expect(z.restbestand).toBe(2);
    expect(z.tageReleaseBisEinstellen).toBe(Math.round((tag(100) - Date.UTC(2026, 8, 1)) / TAG_MS));
  });
  it("kennzeichnet junge Fenster als nicht voll", () => {
    const jung = arts.map((a) => ({ ...a, startMs: tag(10) }));
    const [z] = berechneSets(jung, [{ articleId: "a", soldAt: tag(5), qty: 1, unitPrice: 20 }], {}, now, undefined, 1);
    expect(z.fenster[4].voll).toBe(false);
  });
  it("blendet kleine Sets ohne Erscheinungsdatum aus", () => {
    expect(berechneSets(arts, verk, {}, now)).toHaveLength(0);
  });
});

describe("Herkunft und Übrig", () => {
  it("trennt nach EK und rechnet übrig", () => {
    const arts = [
      { id: "a", set: "T", name: "A", stock: 1, ek: 0, preis: 20, eingestellt: false, startMs: tag(50) },
      { id: "b", set: "T", name: "B", stock: 0, ek: 3, preis: 10, eingestellt: true, startMs: tag(50) },
    ];
    const verk = [{ articleId: "b", soldAt: tag(40), qty: 2, unitPrice: 10 }, { articleId: "a", soldAt: tag(30), qty: 1, unitPrice: 30 }];
    const [z] = berechneSets(arts, verk, { T: { displays: 1, preis: 5 } }, now, undefined, 1);
    expect(z.umsatzMitEk).toBe(20);
    expect(z.umsatzOhneEk).toBe(30);
    expect(z.ekKostenVerkauft).toBe(6);
    expect(z.uebrigUnten).toBe(Math.round((z.netto - 5 - 6) * 100) / 100);
    expect(z.zurueckStueck).toBe(1);
    expect(z.zurueckWert).toBe(20);
  });
});

describe("Displaypreis-Vorrang", () => {
  const arts = [{ id: "a", set: "MZMU", name: "A", stock: 0, startMs: tag(50) }];
  const verk = [{ articleId: "a", soldAt: tag(40), qty: 1, unitPrice: 10 }];
  it("Cardmarket statt Annahme, Eintrag vor Cardmarket", () => {
    expect(berechneSets(arts, verk, {}, now, undefined, 1, { MZMU: 68.13 })[0].preisQuelle).toBe("Cardmarket heute");
    const z = berechneSets(arts, verk, { MZMU: { preis: 50, displays: 2 } }, now, undefined, 1, { MZMU: 68.13 })[0];
    expect(z.preisQuelle).toBe("eingetragen");
    expect(z.einsatz).toBe(100);
  });
});
