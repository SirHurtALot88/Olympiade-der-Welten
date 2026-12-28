import { describe, expect, it } from "vitest";
import { abgabeKosten, abgabeLohnt, mitLohnKurve } from "@/lib/schatten/schatten-kern";

describe("kauf-mit-abfindung: Kosten und Nutzen einer Aufloesung", () => {
  const vertrag = { g: 10, e: 5 };

  it("ohne Regel kostet nichts und alles lohnt", () => {
    expect(abgabeKosten(vertrag)).toBe(0);
    expect(abgabeLohnt(20, 19, abgabeKosten(vertrag))).toBe(true);
  });

  it("mit Regel: Anteil x Gehalt x Restjahre, mindestens ein halbes Jahr", () => {
    mitLohnKurve(null, () => {
      expect(abgabeKosten(vertrag)).toBeCloseTo(24);
      expect(abgabeKosten({ g: 10, e: 2 })).toBeCloseTo(4);
    }, false, false, false, false, false, false, false, false, false, null, false, false, false, 0, { anteil: 0.8, saison: 2 });
    expect(abgabeKosten(vertrag)).toBe(0);
  });

  it("der Zugewinn muss Abfindung samt Handgeld decken", () => {
    expect(abgabeLohnt(28, 24, 12)).toBe(false);
    expect(abgabeLohnt(40, 24, 12)).toBe(true);
    expect(abgabeLohnt(40, 24, 12, 5)).toBe(false);
  });
});
