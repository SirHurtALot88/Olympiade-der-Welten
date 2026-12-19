import { describe, expect, it } from "vitest";
import {
  abloeseHoverText,
  abloeseKern,
  abloeseVertragFaktor,
  gespielterSaisonAnteil,
  restSaisonenMitBruchteil,
} from "@/lib/market/abloese-modell";

describe("Abloese-Modell P1a: Vertrags-Faktor", () => {
  it("Stuetzpunkte aus Konzept 8: 3+ Saisons 1,00, 2 = 0,85, 1 = 0,55, halbes Jahr 0,35, nichts = 0", () => {
    expect(abloeseVertragFaktor(5)).toBe(1);
    expect(abloeseVertragFaktor(3)).toBe(1);
    expect(abloeseVertragFaktor(2)).toBeCloseTo(0.85, 6);
    expect(abloeseVertragFaktor(1)).toBeCloseTo(0.55, 6);
    expect(abloeseVertragFaktor(0.5)).toBeCloseTo(0.35, 6);
    expect(abloeseVertragFaktor(0)).toBe(0);
  });

  it("ist stetig und steigt mit der Restlaufzeit (kein starrer Pauschalabschlag)", () => {
    let letzter = -1;
    for (let r = 0; r <= 3.2; r += 0.1) {
      const f = abloeseVertragFaktor(r);
      expect(f).toBeGreaterThanOrEqual(letzter);
      letzter = f;
    }
    expect(abloeseVertragFaktor(1.5)).toBeCloseTo(0.7, 6);
    expect(abloeseVertragFaktor(0.25)).toBeCloseTo(0.175, 6);
  });
});

describe("Abloese-Modell P1a: Richtpreis", () => {
  it("langer Vertrag, neutrale Nachfrage: gleich dem heutigen Verkaufswert (MW x Bracket)", () => {
    const e = abloeseKern({ marktwert: 40, bracketFaktor: 0.97, restSaisons: 3 });
    expect(e.richtpreis).toBeCloseTo(38.8, 2);
    expect(e.begrenztDurch).toBeNull();
  });

  it("Beispiel aus dem Konzept: 40 C, halbes Jahr Rest, Wechselwunsch = 10,5 C", () => {
    const e = abloeseKern({ marktwert: 40, bracketFaktor: 1, restSaisons: 0.5, wechselwunsch: true });
    expect(e.richtpreis).toBeCloseTo(10.5, 2);
  });

  it("Vertrag zu Ende: ablösefrei, 0 C", () => {
    const e = abloeseKern({ marktwert: 40, bracketFaktor: 1.5, restSaisons: 0 });
    expect(e.abloesefrei).toBe(true);
    expect(e.richtpreis).toBe(0);
    expect(abloeseHoverText(e)).toContain("ablösefrei");
  });

  it("Deckel 2,0 x MW und Untergrenze 0,5 x MW bei zwei und mehr Saisons", () => {
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 1.65, restSaisons: 3, nachfrage: 1.4 }).richtpreis).toBe(20);
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 0.3, restSaisons: 3 }).richtpreis).toBe(5);
  });

  it("bei kurzem Vertrag fällt die Untergrenze auf 0,10 x MW", () => {
    const e = abloeseKern({ marktwert: 10, bracketFaktor: 0.3, restSaisons: 0.1, wechselwunsch: true });
    expect(e.richtpreis).toBe(1);
    expect(e.begrenztDurch).toBe("untergrenze");
  });

  it("Untergrenze 35 % der Restgehaelter hebt teure lange Vertraege an", () => {
    const e = abloeseKern({ marktwert: 10, bracketFaktor: 0.3, restSaisons: 1.9, jahresgehalt: 12 });
    expect(e.untergrenze).toBeCloseTo(0.35 * 12 * 1.9, 2);
    expect(e.richtpreis).toBeCloseTo(7.98, 2);
    expect(e.begrenztDurch).toBe("restgehalt");
  });

  it("Nachfrage wird auf 0,90 bis 1,40 geklemmt", () => {
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 1, restSaisons: 3, nachfrage: 9 }).faktoren.nachfrage).toBe(1.4);
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 1, restSaisons: 3, nachfrage: 0 }).faktoren.nachfrage).toBe(0.9);
  });

  it("Hover nennt alle Faktoren", () => {
    const t = abloeseHoverText(abloeseKern({ marktwert: 40, bracketFaktor: 1.1, restSaisons: 2 }));
    for (const w of ["Marktwert", "Bracket", "Vertrag", "Nachfrage", "Wechselwunsch", "bisherigen Preis"]) expect(t).toContain(w);
  });
});

describe("Abloese-Modell P1a: Restlaufzeit mit Bruchteil", () => {
  const spielstand = (gewertet: number, tick = false) =>
    ({
      season: { id: "season-3", name: "Saison 3", matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`) },
      seasonState: {
        seasonId: "season-3",
        matchdayResults: Array.from({ length: gewertet }, (_, i) => ({ seasonId: "season-3", matchdayId: `md-${i + 1}` })),
        ...(tick ? { preSeasonWorkflowLogs: [{ stepId: "season_end_contract_tick", fromSeasonId: "season-3", status: "applied" }] } : {}),
      },
    }) as never;

  it("Saisonanteil zählt gewertete Spieltage", () => {
    expect(gespielterSaisonAnteil(spielstand(0))).toBe(0);
    expect(gespielterSaisonAnteil(spielstand(10))).toBe(0.5);
    expect(gespielterSaisonAnteil(spielstand(20))).toBe(1);
  });

  it("Laufzeit 1 zu Saisonbeginn = 1 Saison Rest, zur Saisonmitte = 0,5", () => {
    const eintrag = { contractLength: 1, contractEndSeasonNumber: 3 };
    expect(restSaisonenMitBruchteil(spielstand(0), eintrag)).toBe(1);
    expect(restSaisonenMitBruchteil(spielstand(10), eintrag)).toBe(0.5);
    expect(restSaisonenMitBruchteil(spielstand(20), eintrag)).toBe(0);
  });

  it("nach der Saisonende-Alterung gilt die Saison als vorbei: die Endsaison wird um einen Versatz richtig gelesen", () => {
    // Laufzeit 2 vor der Alterung (Ende Saison 4) steht danach auf 1; ohne gesetzte Endsaison gibt der Versatz wieder 4.
    const nachAlterung = spielstand(20, true);
    expect(restSaisonenMitBruchteil(nachAlterung, { contractLength: 1 })).toBe(1);
    expect(restSaisonenMitBruchteil(nachAlterung, { contractLength: 0 })).toBe(0);
  });
});
