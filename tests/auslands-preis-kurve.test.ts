import { describe, expect, it } from "vitest";
import { auslandsAnteil, auslandsKiAnnahmeSchwelle, auslandsPreisFuerSpieler, auslandsSpanne, lueckenNutzen } from "@/lib/schatten/auslands-preis";
import { SALE_FACTOR_BRACKET_RANGES } from "@/lib/market/verkaufsfaktor-kern";

describe("Auslandspreis dynamisch: Kurve", () => {
  it("die Spanne faellt mit dem Marktwert und liegt unter der alten Bracket-Obergrenze", () => {
    const mws = [5, 12, 20, 30, 50, 100];
    const spannen = mws.map((m) => auslandsSpanne(m));
    for (let i = 1; i < spannen.length; i += 1) expect(spannen[i]!).toBeLessThanOrEqual(spannen[i - 1]!);
    for (const s of spannen) expect(1 + s).toBeLessThan(SALE_FACTOR_BRACKET_RANGES[1].maxFactor);
    expect(1 + auslandsSpanne(100)).toBeLessThanOrEqual(1.2);
  });

  it("Zahlentabelle MW 5/12/30/50/100: Grundpreis und Luecken-Ausnahme AUR", () => {
    const grund = [5, 12, 30, 50, 100].map((m) => auslandsPreisFuerSpieler(m, "AUR", 0) / m);
    const luecke = [5, 12, 30, 50, 100].map((m) => auslandsPreisFuerSpieler(m, "AUR", 1) / m);
    for (let i = 0; i < grund.length; i += 1) expect(luecke[i]!).toBeGreaterThan(grund[i]!);
    // 12 C: Ausnahme bis ~1,4, 100 C: Ausnahme nur ~1,16 (nicht 1,65).
    expect(luecke[1]!).toBeCloseTo(1.4, 1);
    expect(luecke[4]!).toBeLessThan(1.2);
    expect(grund[4]!).toBeLessThan(1.08);
  });

  it("Kontinente: schwache zahlen im Grundfall weniger; die Luecke hebt alle auf den vollen Anteil", () => {
    expect(auslandsAnteil("AUR", 0)).toBeGreaterThan(auslandsAnteil("SOL", 0));
    expect(auslandsAnteil("SOL", 0)).toBeGreaterThan(auslandsAnteil("BRU", 0));
    expect(auslandsAnteil("VES", 1)).toBe(1);
    expect(auslandsAnteil("AUR", 0.5)).toBe(auslandsAnteil("AUR", 0));
  });

  it("Luecken-Nutzen: ein Klub mit weniger als sechs Spielern hat eine echte Luecke, ein voller Kader kaum", () => {
    expect(lueckenNutzen([20, 18, 15], 25)).toBe(1);
    expect(lueckenNutzen([30, 28, 26, 25, 24, 22, 10], 30)).toBeLessThan(0.3);
    expect(lueckenNutzen([30, 28, 26, 25, 24, 10], 30)).toBeGreaterThan(0.6);
  });

  it("KI-Annahme: Schwelle ueber dem Marktwert, bei teuren Spielern naeher am MW", () => {
    expect(auslandsKiAnnahmeSchwelle(12) / 12).toBeGreaterThan(auslandsKiAnnahmeSchwelle(100) / 100);
    expect(auslandsKiAnnahmeSchwelle(100)).toBeGreaterThan(100);
  });
});
