/** ANGEBOTSREGEL (Chris, 02.01., Doku `docs/regeln/angebots-regel.md`): Extra-Handgeld, Laufzeit über Wunsch, Einsatzprämie. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bewerteLaufzeit, laufzeitFenster } from "@/lib/contracts/laufzeit-forderung";
import { gesamtRangAusStaerken } from "@/lib/foundation/draft-kopf-rang";
import type { GameState } from "@/lib/data/olyDataTypes";
import { HANDGELD_WERT, handgeldBonusFuer } from "@/lib/market/handgeld-aufschlag";
import { praemieJeEinsatz, praemieNachlassNeu } from "@/lib/market/spieler-klauseln";
import { preisStufe, preisPool } from "@/app/foundation/draft-modern/draft-preis-farbe";
import { angebotsRegelAktivFuer, stempleAngebotsRegel, stempleAngebotsRegelNeuesSpiel } from "@/lib/resolve/angebots-regel";

const ENV = ["OLY_ANGEBOTS_REGEL", "NEXT_PUBLIC_OLY_ANGEBOTS_REGEL"] as const;
const gemerkt: Record<string, string | undefined> = {};

const spielstand = () =>
  ({ scenarioMeta: { gameMode: "battle" }, season: { id: "season-1", matchdayIds: ["season-1-md-1"] }, seasonState: { seasonId: "season-1", matchdayResults: [] } }) as unknown as GameState;

describe("Extra-Handgeld", () => {
  it("1 C zählt wie 0,6 C (Vorne schwer 0,8 C) Gehalt über die Laufzeit", () => {
    expect(handgeldBonusFuer(1, 2.5, { laufzeit: 5, vorneSchwer: false })).toBeCloseTo(0.6 / 5 / 2.5, 6);
    expect(handgeldBonusFuer(1, 2.5, { laufzeit: 5, vorneSchwer: true })).toBeCloseTo(0.8 / 5 / 2.5, 6);
    expect(handgeldBonusFuer(1000, 2.5, { laufzeit: 1, vorneSchwer: true })).toBeLessThanOrEqual(HANDGELD_WERT.maxBonus);
  });
});

describe("Laufzeit über dem Wunsch", () => {
  const fenster = { ...laufzeitFenster({ idealLength: 2, preferredMinLength: 1, preferredMaxLength: 4 }, 0.5), langJeSaison: 0.08 };
  it("je Saison 8 % ab der Wunschlänge, Wunsch −5 %, dazwischen nichts", () => {
    expect(bewerteLaufzeit(fenster, 2).aufschlagPct).toBeCloseTo(-0.05, 6);
    expect(bewerteLaufzeit(fenster, 3).aufschlagPct).toBeCloseTo(0.08, 6);
    expect(bewerteLaufzeit(fenster, 5).aufschlagPct).toBeCloseTo(0.24, 6);
    expect(bewerteLaufzeit(fenster, 1).aufschlagPct).toBe(0);
  });
});

describe("Einsatzprämie", () => {
  it("3 % des Gehalts je Einsatz, Nachlass = halber Wert der Einsätze", () => {
    expect(praemieJeEinsatz(10, true)).toBeCloseTo(0.3, 6);
    expect(praemieJeEinsatz(10)).toBeCloseTo(0.05, 6);
    expect(praemieNachlassNeu(10)).toBeCloseTo(0.15, 6);
  });
});

describe("Preisfarben und Kopfrang", () => {
  it("günstig ist blau, teuer rot, gleiche Anzeige gleiche Farbe", () => {
    const pool = preisPool([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(preisStufe(1, pool)).toBe("blau");
    expect(preisStufe(10, pool)).toBe("rot");
    expect(preisStufe(null, pool)).toBeNull();
  });

  it("Gesamtrang aus der Summe der Tafel-Stärken", () => {
    const staerken = { a: { x: 30, y: 30 }, b: { x: 50, y: 20 }, c: { x: 10, y: 10 } };
    expect(gesamtRangAusStaerken(staerken, "a")).toBe(2);
    expect(gesamtRangAusStaerken(staerken, "b")).toBe(1);
    expect(gesamtRangAusStaerken(staerken, "z")).toBeNull();
  });
});

describe("Stempel: nur neue Spiele, Rückweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("laufender Spielstand bleibt alt, neues Spiel bekommt die Regel", () => {
    expect(angebotsRegelAktivFuer(stempleAngebotsRegel(spielstand()))).toBe(false);
    expect(angebotsRegelAktivFuer(stempleAngebotsRegelNeuesSpiel(spielstand()))).toBe(true);
  });

  it("OLY_ANGEBOTS_REGEL=alt und alt-sofort", () => {
    process.env.OLY_ANGEBOTS_REGEL = "alt";
    expect(angebotsRegelAktivFuer(stempleAngebotsRegelNeuesSpiel(spielstand()))).toBe(false);
    delete process.env.OLY_ANGEBOTS_REGEL;
    const neu = stempleAngebotsRegelNeuesSpiel(spielstand());
    process.env.OLY_ANGEBOTS_REGEL = "alt-sofort";
    expect(angebotsRegelAktivFuer(neu)).toBe(false);
  });
});
