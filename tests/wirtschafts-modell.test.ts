import { describe, expect, it } from "vitest";

import { verkaufsfaktorFuerRang } from "@/lib/market/verkaufsfaktor-kern";
import { fuehreLaufAus, kennzahlen, ladeRohdaten, STANDARD } from "../scripts/wirtschafts-modell/kern";

const roh = ladeRohdaten();
const lauf = (extra: Partial<typeof STANDARD> = {}) => fuehreLaufAus({ ...STANDARD, saisons: 3, ...extra }, roh);

describe("Wirtschafts-Modell (schnelle Rechnung, ohne Arena)", () => {
  it("gleicher Seed gibt gleiche Zahlen, anderer Seed andere", () => {
    const a = kennzahlen(lauf({ seed: 7 }));
    const b = kennzahlen(lauf({ seed: 7 }));
    const c = kennzahlen(lauf({ seed: 8 }));
    expect(a).toEqual(b);
    expect(a[2]!.ligaVermoegen).not.toBe(c[2]!.ligaVermoegen);
  });

  it("jede Kassenveraenderung ist gebucht: Kasse Ende = Kasse Start + Buchungssaldo", () => {
    const w = lauf({ seed: 3, faktoren: [0.82, 1.0, 1.24] });
    for (const z of w.saisonZeilen) {
      expect(Math.abs(z.kasseEnde - z.kasseStart - z.buchungssaldo)).toBeLessThan(0.3);
    }
  });

  it("Topf stimmt mit Faktor mal Summe(Kosten minus Plan) ueberein und die Kader bleiben in den Grenzen", () => {
    const w = lauf({ seed: 5 });
    for (const p of w.topfProbe) expect(Math.abs(p.topf - p.soll)).toBeLessThan(1);
    for (const z of w.saisonZeilen) {
      expect(z.kaderN).toBeLessThanOrEqual(16);
      expect(z.kasseEnde).toBeGreaterThanOrEqual(0);
      expect(z.schuld).toBeGreaterThanOrEqual(0);
    }
    expect(w.saisonZeilen).toHaveLength(40 * 3);
  });

  it("Faktor wirkt in die richtige Richtung und bei 1,0 bleibt das Liga-Vermoegen nahe stehen", () => {
    const vermoegen = (faktor: number) => kennzahlen(lauf({ seed: 2, faktoren: [faktor] }))[2]!.ligaVermoegen;
    const schlecht = vermoegen(0.82);
    const mitte = vermoegen(1.0);
    const gut = vermoegen(1.24);
    expect(schlecht).toBeLessThan(mitte);
    expect(mitte).toBeLessThan(gut);
    const start = kennzahlen(lauf({ seed: 2, saisons: 1 }))[0]!.ligaVermoegen;
    expect(Math.abs(mitte - start) / start).toBeLessThan(0.05);
  });

  it("ablösefreies Vertragsende bucht keinen Erloes, die heutige Regel schon", () => {
    const vk = lauf({ seed: 4, vertragsende: "vk" }).transfers.filter((t) => t.art === "vertragsende");
    const frei = lauf({ seed: 4, vertragsende: "frei" }).transfers;
    expect(vk.length).toBeGreaterThan(0);
    expect(vk.every((t) => t.preis > 0)).toBe(true);
    expect(frei.filter((t) => t.art === "vertragsende")).toHaveLength(0);
    expect(frei.filter((t) => t.art === "vertragsende-frei").every((t) => t.preis === 0)).toBe(true);
  });
});

describe("Verkaufsfaktor aus der gemeinsamen Rechenstelle", () => {
  it("unter 8 Spielern gilt Faktor 1, sonst Spanne der Stufe mit Rangbonus und Untergrenze 0,65", () => {
    expect(verkaufsfaktorFuerRang(5, 0, 7).saleFactor).toBe(1);
    const bester = verkaufsfaktorFuerRang(5, 0, 20);
    expect(bester.baseFactor).toBeCloseTo(1.33, 5);
    expect(bester.rankBonus).toBeCloseTo(0.15, 5);
    expect(bester.saleFactor).toBeCloseTo(1.48, 5);
    const schlechtester = verkaufsfaktorFuerRang(1, 19, 20);
    expect(schlechtester.saleFactor).toBeCloseTo(0.65, 5);
  });
});
