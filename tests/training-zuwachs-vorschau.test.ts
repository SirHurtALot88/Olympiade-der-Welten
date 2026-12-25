import { describe, expect, it } from "vitest";

import { attributZeilenAusPrognose, gebuchtJeAttribut } from "@/lib/training/attribut-zeilen-prognose";

const zeile = (attributeKey: string, before: number) => ({ attributeKey, before, training: 4, performance: 1, regression: 0, spillover: 2, delta: 7, after: before + 7 });

describe("Zwoelf Attribute: Zahlen aus der Prognose nach Trainingsplan (25.12.)", () => {
  it("die Summe der Spalte Saison ist genau Netto aus der Prognose", () => {
    const zeilen = [zeile("will", 50), zeile("health", 40)];
    const prognose = {
      zuwachsJeAttribut: { will: 9, health: 2 },
      leistungJeAttribut: { will: 3, health: 1 },
      abbauJeAttribut: { will: 0.5 },
      nettoJeAttribut: { will: 11.5, health: 3 },
      nettoSumme: 14.5,
    };
    const neu = attributZeilenAusPrognose(zeilen as never, prognose as never) as Array<{ delta: number; after: number; spillover: number }>;
    expect(neu.reduce((s, z) => s + z.delta, 0)).toBeCloseTo(prognose.nettoSumme, 6);
    expect(neu[0]!.after).toBeCloseTo(61.5, 6);
    expect(neu.every((z) => z.spillover === 0)).toBe(true);
  });

  it("mitten in der Saison zaehlt das Gebuchte mit: Summe = Netto Saison, Saisonende = heute + Rest", () => {
    const gameState = { season: { id: "s1" } };
    const player = {
      attributeSheetStats: { will: 55 },
      seasonTrainingAccumulator: { seasonId: "s1", startAttribute: { will: 50 }, verlauf: [{ s: "t", m: "st-1", z: { will: 4 }, p: { will: 2 }, a: { will: 1 } }] },
    };
    const gebucht = gebuchtJeAttribut(player as never, gameState as never);
    const prognose = { zuwachsJeAttribut: { will: 3 }, leistungJeAttribut: {}, abbauJeAttribut: {}, nettoJeAttribut: { will: 3 } };
    const [neu] = attributZeilenAusPrognose([zeile("will", 55)] as never, prognose as never, gebucht) as Array<{ delta: number; after: number; training: number }>;
    expect(neu!.delta).toBeCloseTo(8, 6);
    expect(neu!.training).toBeCloseTo(7, 6);
    expect(neu!.after).toBeCloseTo(58, 6);
  });

  it("ohne Prognose bleiben die Zeilen wie sie sind", () => {
    const zeilen = [zeile("will", 50)];
    expect(attributZeilenAusPrognose(zeilen as never, null)).toBe(zeilen);
  });
});
