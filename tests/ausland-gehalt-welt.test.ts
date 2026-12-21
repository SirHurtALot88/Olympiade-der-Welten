import { describe, expect, it } from "vitest";
import { bietAufschlag, bietSpielraum, erzeugeSchattenWelt, gehaltZiel, geldkraftVon, mitLohnKurve, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { GEHALT_QUOTE, GEHALT_WELT_AUFSCHLAG, GELDKRAFT } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

function pool(n = 2400): SpielerMw[] {
  const r = zufall(7);
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
}

describe("Auslandsgehalt: Weltpreis (Stempel auslandGehaltWelt)", () => {
  it("alt: Gehalt mal Geldkraft; neu: Weltpreis mit wenigen Prozent Aufschlag", () => {
    expect(gehaltZiel(50, "AUR")).toBeCloseTo(GEHALT_QUOTE * 50 * GELDKRAFT.AUR, 6);
    expect(gehaltZiel(50, "VES")).toBeCloseTo(GEHALT_QUOTE * 50 * GELDKRAFT.VES, 6);
    mitLohnKurve(null, () => {
      expect(gehaltZiel(50, "AUR")).toBeCloseTo(GEHALT_QUOTE * 50 * 1.05, 6);
      expect(gehaltZiel(50, "SOL")).toBeCloseTo(GEHALT_QUOTE * 50 * 1.03, 6);
      expect(gehaltZiel(50, "BRU")).toBeCloseTo(GEHALT_QUOTE * 50, 6);
      expect(gehaltZiel(50, "VES")).toBeCloseTo(GEHALT_QUOTE * 50, 6);
      // Aurelien zahlt hoechstens ein paar Prozent mehr als Vesperia, nie das Doppelte
      expect(gehaltZiel(50, "AUR") / gehaltZiel(50, "VES")).toBeLessThan(1.1);
    }, true);
    // der Modus ist danach wieder aus (auch verschachtelt)
    expect(gehaltZiel(50, "AUR")).toBeCloseTo(GEHALT_QUOTE * 50 * GELDKRAFT.AUR, 6);
    expect(GEHALT_WELT_AUFSCHLAG.AUR).toBeLessThanOrEqual(1.1);
  });

  it("Geldkraft der Einnahmen: mit Weltpreis sind nur die armen Kontinente etwas enger", () => {
    expect(geldkraftVon("BRU")).toBe(GELDKRAFT.BRU);
    mitLohnKurve(null, () => {
      expect(geldkraftVon("AUR")).toBe(GELDKRAFT.AUR);
      expect(geldkraftVon("SOL")).toBe(GELDKRAFT.SOL);
      expect(geldkraftVon("BRU")).toBeLessThan(GELDKRAFT.BRU);
      expect(geldkraftVon("VES")).toBeLessThan(GELDKRAFT.VES);
    }, true);
  });

  it("Biet-Spielraum: nur im Weltpreis-Modus, nur ab Star-Marktwert, ohne Passung die Haelfte", () => {
    expect(bietSpielraum("AUR", 80, 2)).toBe(0);
    mitLohnKurve(null, () => {
      expect(bietSpielraum("AUR", 80, 1.2)).toBeCloseTo(0.3, 6);
      expect(bietSpielraum("AUR", 80, 0.2)).toBeCloseTo(0.15, 6);
      expect(bietSpielraum("AUR", 80)).toBeCloseTo(0.15, 6);
      expect(bietSpielraum("SOL", 80, 1)).toBeCloseTo(0.2, 6);
      expect(bietSpielraum("BRU", 80, 1)).toBeCloseTo(0.08, 6);
      expect(bietSpielraum("VES", 80, 1)).toBeCloseTo(0.04, 6);
      expect(bietSpielraum("AUR", 10, 2)).toBe(0);
    }, true);
  });

  it("Aufschlag des Gewinners: gerade genug fuer den zweiten, nie ueber dem eigenen Spielraum, ohne zweiten keiner", () => {
    expect(bietAufschlag(0.3, [0.2, 0.08])).toBeCloseTo(0.2, 6);
    expect(bietAufschlag(0.3, [0.04])).toBeCloseTo(0.04, 6);
    expect(bietAufschlag(0.2, [0.3])).toBeCloseTo(0.2, 6);
    expect(bietAufschlag(0.3, [])).toBe(0);
  });

  it("Erstverteilung: alt bleibt wie vorher, neu ist deterministisch, jeder Klub hat einen Kader", () => {
    const eingabe = { stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: 300, saison: 1, seed: "w", bremse: "neu" as const };
    const alt = erzeugeSchattenWelt(eingabe);
    const neuA = mitLohnKurve(null, () => erzeugeSchattenWelt(eingabe), true);
    const neuB = mitLohnKurve(null, () => erzeugeSchattenWelt(eingabe), true);
    expect(JSON.stringify(neuA)).toBe(JSON.stringify(neuB));
    expect(JSON.stringify(neuA)).not.toBe(JSON.stringify(alt));
    const ids = neuA.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of neuA.teams) expect(t.spieler.length).toBeGreaterThanOrEqual(5);
    // Gleiche Spieler kosten in Vesperia und Aurelien (fast) gleich viel: Gehalt je Marktwert hoechstens 5 % + Biet-Aufschlag auseinander
    const mw = new Map(pool().map((s) => [s.id, s.mw] as const));
    const jeMw = (k: string) => {
      const v = neuA.teams.filter((t) => t.k === k).flatMap((t) => t.spieler.filter((x) => (mw.get(x.p) ?? 0) < 30));
      return v.reduce((a, x) => a + x.g, 0) / v.reduce((a, x) => a + (mw.get(x.p) ?? 0), 0);
    };
    expect(jeMw("AUR") / jeMw("VES")).toBeLessThan(1.08);
  });
});
