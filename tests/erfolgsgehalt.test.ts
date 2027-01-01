import { describe, expect, it } from "vitest";

import { erfolgsRabattC, leseErfolgsBoni, zieleFuerLiga } from "@/lib/contracts/erfolgsgehalt";
import { gesamtPunkteFaktor, leseVertragsPunkteWahl, vertragsKennung } from "@/lib/contracts/vertrags-punkte";

describe("Erfolgsgehalt", () => {
  it("Liga 2 hat Aufstieg statt Meister und keinen Klassenerhalt", () => {
    expect(zieleFuerLiga("liga1")).toEqual(["meister", "top3", "top6", "top10", "klassenerhalt"]);
    expect(zieleFuerLiga("liga2")).toEqual(["aufstieg", "top3", "top6", "top10"]);
  });

  it("ein unrealistischer Bonus spart kaum, ein ehrgeiziger Spieler in starkem Kader spart mehr", () => {
    const boni = [{ ziel: "top10" as const, betrag: 1 }, { ziel: "top3" as const, betrag: 1.5 }];
    const stark = erfolgsRabattC(boni, 2, 80, 10);
    expect(stark).toBeGreaterThan(1);
    expect(stark).toBeLessThan(2);
    expect(erfolgsRabattC(boni, 20, 80, 10)).toBeLessThan(0.2);
    expect(erfolgsRabattC(boni, 2, 20, 10)).toBeLessThan(stark);
    expect(erfolgsRabattC([{ ziel: "top10", betrag: 1000 }], 1, 80, 10)).toBeLessThanOrEqual(8);
  });

  it("liest hoechstens drei Boni, je Ziel einmal", () => {
    expect(leseErfolgsBoni([{ ziel: "top3", betrag: 1 }, { ziel: "top3", betrag: 2 }, { ziel: "x", betrag: 1 }, { ziel: "top6", betrag: -1 }])).toEqual([{ ziel: "top3", betrag: 1 }]);
    const wahl = leseVertragsPunkteWahl({ erfolg: [{ ziel: "top3", betrag: 1 }] })!;
    expect(vertragsKennung(wahl)).toContain("top3:1");
    expect(vertragsKennung(leseVertragsPunkteWahl({})!)).toBe("-|-|0");
  });

  it("der Erfolgs-Faktor wirkt neben den Grenzen von Rolle und Klauseln", () => {
    expect(gesamtPunkteFaktor({ faktor: 0.85, erfolg: { faktor: 0.9 } } as never)).toBeCloseTo(0.765);
  });
});
