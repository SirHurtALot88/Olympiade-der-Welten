import { describe, expect, it } from "vitest";

import {
  SPONSOR_VERTRAGSFORM,
  kiBonusGewicht,
  vertragsformLatte,
  vertragsformZahlen,
  vertragsformenVerteilen,
} from "@/lib/sponsors/sponsor-vertragsform-modell";
import { naechsteStufeSatz, zielAnteil, zielAuszahlung, zielLeiter } from "@/lib/sponsors/sponsor-ziel-leiter";

const lage = { kader: 16, ligaGroesse: 20 };
const latte = (typ: Parameters<typeof vertragsformLatte>[0], start: number, sterne: 2 | 3 | 4 | 5, liga: 1 | 2 = 1) => vertragsformLatte(typ, start, sterne, liga, lage)!;

describe("Vertragsform: Betraege", () => {
  it("Tabelle aus der Bauanleitung bei W = 17,8 (Liga 1, 3 Sterne)", () => {
    const z = (f: "sicher" | "ausgewogen" | "risiko") => vertragsformZahlen(17.8, 3, f);
    expect([z("sicher").fest, z("sicher").bonusMax].map((x) => Math.round(x * 10) / 10)).toEqual([14.8, 4.4]);
    expect([z("ausgewogen").fest, z("ausgewogen").bonusMax].map((x) => Math.round(x * 10) / 10)).toEqual([11.6, 10.4]);
    expect([z("risiko").fest, z("risiko").bonusMax].map((x) => Math.round(x * 10) / 10)).toEqual([7.3, 18.3]);
  });

  it("Erwartung = Fest + 60 % vom Bonus, mehr Risiko bringt im Schnitt etwas mehr", () => {
    for (const f of ["sicher", "ausgewogen", "risiko"] as const) {
      const z = vertragsformZahlen(20, 4, f);
      expect(z.fest + SPONSOR_VERTRAGSFORM.planQuote * z.bonusMax).toBeCloseTo(z.erwartung, 9);
      expect(z.erwartung).toBeCloseTo(20 * 1.25 * SPONSOR_VERTRAGSFORM.formen[f].wagnis, 9);
    }
  });

  it("Sternfaktoren 0,60 bis 1,50; 1 Stern hat keinen Bonus und zahlt alles fest", () => {
    expect([1, 2, 3, 4, 5].map((s) => vertragsformZahlen(10, s as 1, "ausgewogen").wert)).toEqual([6, 8, 10, 12.5, 15]);
    const eins = vertragsformZahlen(10, 1, "risiko");
    expect(eins).toEqual({ wert: 6, fest: 6, bonusMax: 0, erwartung: 6 });
  });
});

describe("Vertragsform: Formen nach Sternen", () => {
  it("wenigste Sterne Sicher, meiste Risiko", () => {
    expect(vertragsformenVerteilen([{ sterne: 4, los: 0.1 }, { sterne: 2, los: 0.2 }, { sterne: 5, los: 0.3 }])).toEqual(["ausgewogen", "sicher", "risiko"]);
  });
  it("Gleichstand entscheidet das Los, auch bei drei gleichen Sternen", () => {
    expect(vertragsformenVerteilen([{ sterne: 3, los: 0.9 }, { sterne: 3, los: 0.1 }, { sterne: 3, los: 0.5 }])).toEqual(["risiko", "sicher", "ausgewogen"]);
  });
  it("1 Stern ist immer Sicher", () => {
    expect(vertragsformenVerteilen([{ sterne: 1, los: 0.5 }, { sterne: 1, los: 0.6 }, { sterne: 3, los: 0.1 }])).toEqual(["sicher", "sicher", "risiko"]);
  });
});

describe("Vertragsform: Latten je Typ, Stern und Liga", () => {
  it("Farbplatz: Start minus 2 (Liga 2 minus 1), je Stern ein Platz; halb = Ziel + 4", () => {
    expect([2, 3, 4, 5].map((s) => latte("farbplatz", 10, s as 3).ziel)).toEqual([9, 8, 7, 6]);
    expect([2, 3, 4, 5].map((s) => latte("farbplatz", 10, s as 3, 2).ziel)).toEqual([10, 9, 8, 7]);
    const l = latte("farbplatz", 10, 3);
    expect(zielAnteil(l, l.ziel + 4)).toBe(0.5);
    // Bis Platz 3 ist das Grundziel: Platz halten.
    expect(latte("farbplatz", 3, 3).ziel).toBe(3);
  });

  it("Botschafter: Ziel = erwarteter Platz bei 3 Sternen, je Stern 10 % vom Start; Liga 2 eine Stufe naeher", () => {
    expect([2, 3, 4, 5].map((s) => latte("aushaengeschild", 20, s as 3).ziel)).toEqual([22, 20, 18, 16]);
    expect(latte("aushaengeschild", 20, 3, 2).ziel).toBe(22);
  });

  it("Entwicklung: 55 / 60 / 65 / 70 % des Kaders, bei 16 Spielern 9 / 10 / 10 / 11", () => {
    expect([2, 3, 4, 5].map((s) => latte("entwicklung", 0, s as 3).ziel)).toEqual([9, 10, 10, 11]);
    const l = latte("entwicklung", 0, 3);
    expect(zielAnteil(l, l.ziel)).toBe(1);
    expect(zielAnteil(l, 0)).toBe(0);
  });
});

describe("Vertragsform: Staffel (Geld ab der halben Strecke, nie Abzug)", () => {
  const l = { ziel: 100, null: 0, schwelle: 0.5 };
  it("49 % nichts, 50 % halb, 100 % voll, ueber dem Ziel nicht mehr", () => {
    expect(zielAuszahlung(10, l, 49)).toBe(0);
    expect(zielAuszahlung(10, l, 50)).toBe(5);
    expect(zielAuszahlung(10, l, 75)).toBe(7.5);
    expect(zielAuszahlung(10, l, 100)).toBe(10);
    expect(zielAuszahlung(10, l, 120)).toBe(10);
    expect(zielAuszahlung(10, l, -20)).toBe(0);
  });

  it("die Leiter endet beim letzten zahlenden Wert, nichts beginnt direkt danach", () => {
    const farbe = latte("farbplatz", 10, 3);
    const leiter = zielLeiter("farbplatz", 8, farbe)!;
    expect(leiter.stufen[0]!.wert).toBe(farbe.ziel);
    expect(leiter.stufen.at(-1)!.betrag).toBe(4);
    expect(leiter.stufen.at(-1)!.wert).toBe(farbe.ziel + 4);
    expect(leiter.nichts.wert).toBe(farbe.ziel + 5);
    expect(naechsteStufeSatz("farbplatz", farbe, farbe.ziel + 9)).toBe("Noch 5 Plätze bis zur ersten Stufe.");
  });

  it("alte Latten ohne Schwelle rechnen wie bisher anteilig ab dem ersten Schritt", () => {
    expect(zielAuszahlung(10, { ziel: 100, null: 0 }, 10)).toBe(1);
  });

  it("die Texte der Leiter haben keine Platzhalter", () => {
    for (const typ of ["farbplatz", "aushaengeschild", "entwicklung"] as const) {
      for (const sterne of [2, 3, 4, 5] as const) {
        const leiter = zielLeiter(typ, 7, latte(typ, typ === "farbplatz" ? 9 : 25, sterne))!;
        expect([...leiter.stufen.map((x) => x.text), leiter.nichts.text].join(" ")).not.toMatch(/undefined|NaN|\{|\}/);
      }
    }
  });
});

describe("Vertragsform: Gewicht der KI", () => {
  it("bleibt zwischen 0 und 1 und waechst mit der Risikobereitschaft", () => {
    expect(kiBonusGewicht(0, 0)).toBe(0);
    expect(kiBonusGewicht(1, 1)).toBeLessThanOrEqual(1);
    expect(kiBonusGewicht(0.8, 0.5)).toBeGreaterThan(kiBonusGewicht(0.3, 0.5));
  });
});
