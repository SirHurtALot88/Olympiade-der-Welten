import { describe, expect, it } from "vitest";

import { wunschRechnung, wunschUntergrenze, wuenscheFuer, type WunschPerson } from "@/lib/contracts/spieler-wuensche";

const person = (i: number, teil: Partial<WunschPerson> = {}): WunschPerson => ({
  playerId: `p${i}`,
  traits: i % 3 === 0 ? ["Loyal"] : i % 3 === 1 ? ["Mercenary"] : ["Ambitious"],
  alter: 20 + (i % 15),
  idealLength: 1 + (i % 5),
  shapePreference: "balanced",
  erwartet: "stamm",
  ...teil,
});
const viele = Array.from({ length: 200 }, (_, i) => i);

describe("Spielerwuensche", () => {
  it("zeigt nur Wuensche, die man erfuellen oder ablehnen kann", () => {
    for (const i of viele) {
      const keys = wuenscheFuer(person(i, { kuerzesteLaufzeit: 4 }), { star: false, unzufrieden: false }).map((w) => w.key);
      expect(keys).not.toContain("lang");
      expect(keys).not.toContain("kurz");
      expect(keys).not.toContain("titel");
      expect(keys.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("bringt auch bei Stars mindestens 10 %, selbst wenn er unbedingt bleiben will", () => {
    for (const i of viele) {
      const erfuellt = wuenscheFuer(person(i), { star: true, unzufrieden: i % 2 === 0 });
      const r = wunschRechnung({ bleibe: 0.25, bleibeHeute: 0, erfuellt, schonDrin: 1, star: true });
      expect(r.wuensche).toBeGreaterThanOrEqual(0.1);
    }
  });

  it("macht niemanden teurer als heute", () => {
    for (const i of viele) {
      const erfuellt = wuenscheFuer(person(i), { star: i % 2 === 0, unzufrieden: false });
      const r = wunschRechnung({ bleibe: 0, bleibeHeute: 0.2, erfuellt, schonDrin: 0.9, star: i % 2 === 0 });
      expect(r.faktor).toBeLessThanOrEqual(0.8);
    }
  });

  it("drueckt nicht unter 80 % des heutigen Gehalts, ausser die Karriere geht abwaerts", () => {
    expect(wunschUntergrenze({ ohneAlles: 10, gehalt: 10, laesstNach: false })).toBeCloseTo(8);
    expect(wunschUntergrenze({ ohneAlles: 10, gehalt: 10, laesstNach: true })).toBe(0);
    expect(wunschUntergrenze({ ohneAlles: 6, gehalt: 10, laesstNach: false })).toBeCloseTo(5.4);
    expect(wunschUntergrenze({ ohneAlles: 6, gehalt: 10, laesstNach: true })).toBeCloseTo(5.4);
  });
});
