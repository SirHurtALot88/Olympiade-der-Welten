import { describe, expect, it } from "vitest";
import {
  abgabedruckUeberzaehlig,
  abloeseHoverText,
  abloeseKern,
  abloeseVertragFaktor,
  gespielterSaisonAnteil,
  restSaisonenMitBruchteil,
} from "@/lib/market/abloese-modell";

describe("Abloese-Modell P1b (N12): Vertrags-Faktor", () => {
  it("Stuetzpunkte N12: ab 1 Saison 1,00, halbes Jahr 0,80, nichts = 0, kein Abschlag fuer Laufzeit darueber", () => {
    expect(abloeseVertragFaktor(5)).toBe(1);
    expect(abloeseVertragFaktor(3)).toBe(1);
    expect(abloeseVertragFaktor(2)).toBe(1);
    expect(abloeseVertragFaktor(1)).toBe(1);
    expect(abloeseVertragFaktor(0.5)).toBeCloseTo(0.8, 6);
    expect(abloeseVertragFaktor(0)).toBe(0);
  });

  it("ist stetig und steigt mit der Restlaufzeit (kein Sprung bei 1 Saison)", () => {
    let letzter = -1;
    for (let r = 0; r <= 3.2; r += 0.05) {
      const f = abloeseVertragFaktor(r);
      expect(f).toBeGreaterThanOrEqual(letzter);
      letzter = f;
    }
    expect(abloeseVertragFaktor(0.75)).toBeCloseTo(0.9, 6);
    expect(abloeseVertragFaktor(0.25)).toBeCloseTo(0.4, 6);
    expect(abloeseVertragFaktor(0.999)).toBeGreaterThan(0.99);
  });
});

describe("Abloese-Modell P1b (N12): Abgabedruck nur fuer Ueberzaehlige", () => {
  it("die besten 6 und alle innerhalb des Wunschkaders haben keinen Druck", () => {
    for (let rang = 0; rang < 10; rang += 1) expect(abgabedruckUeberzaehlig(rang, 14, 10, 14)).toBe(0);
  });

  it("ab dem Wunschkader steigend, ab dem Maximum voll", () => {
    expect(abgabedruckUeberzaehlig(10, 14, 10, 14)).toBeCloseTo(0.7, 6);
    expect(abgabedruckUeberzaehlig(11, 14, 10, 14)).toBe(1);
    expect(abgabedruckUeberzaehlig(14, 15, 10, 14)).toBe(1);
  });

  it("kein Druck, solange der Kader nicht ueber dem Wunschkader liegt", () => {
    expect(abgabedruckUeberzaehlig(9, 10, 10, 14)).toBe(0);
    expect(abgabedruckUeberzaehlig(10, 10, 10, 14)).toBe(0);
  });

  it("auch bei kleinem Wunschkader bleiben die besten 6 geschuetzt", () => {
    expect(abgabedruckUeberzaehlig(5, 12, 4, 14)).toBe(0);
    expect(abgabedruckUeberzaehlig(6, 12, 4, 14)).toBe(1);
  });
});

describe("Abloese-Modell P1b (N12): Richtpreis", () => {
  it("Formel-Ebene: mindestens eine Saison Rest, kein Druck, kein Wunsch = MW x halber Bracket (Liga-Schnitt etwa 0,96 x MW)", () => {
    const e = abloeseKern({ marktwert: 40, bracketFaktor: 0.97, restSaisons: 3 });
    expect(e.richtpreis).toBeCloseTo(40 * (1 + 0.5 * (0.97 - 1)), 2);
    expect(e.faktoren.bracket).toBeCloseTo(0.985, 3);
    expect(e.bracketVoll).toBeCloseTo(0.97, 3);
    expect(e.begrenztDurch).toBeNull();
    expect(abloeseKern({ marktwert: 40, bracketFaktor: 0.97, restSaisons: 1 }).richtpreis).toBeCloseTo(e.richtpreis, 6);
  });

  it("Bracket wirkt mit halber Spreizung: 0,65 wird 0,825, 1,65 wird 1,325", () => {
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 0.65, restSaisons: 2 }).faktoren.bracket).toBeCloseTo(0.825, 3);
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 1.65, restSaisons: 2 }).faktoren.bracket).toBeCloseTo(1.325, 3);
  });

  it("halbes Jahr Rest und Wechselwunsch: 40 C x 0,8 x 0,75 = 24 C", () => {
    const e = abloeseKern({ marktwert: 40, bracketFaktor: 1, restSaisons: 0.5, wechselwunsch: true });
    expect(e.richtpreis).toBeCloseTo(24, 2);
  });

  it("Abgabedruck: Abschlag 0,90 - 0,40 x A, Untergrenze 0,25 x MW", () => {
    const e = abloeseKern({ marktwert: 40, bracketFaktor: 1, restSaisons: 2, abgabedruck: 0.7 });
    expect(e.faktoren.abgabedruck).toBeCloseTo(0.62, 3);
    expect(e.richtpreis).toBeCloseTo(24.8, 2);
    const voll = abloeseKern({ marktwert: 40, bracketFaktor: 0.65, restSaisons: 0.2, abgabedruck: 1, wechselwunsch: true });
    expect(voll.richtpreis).toBe(10);
    expect(voll.untergrenze).toBe(10);
    expect(voll.begrenztDurch).toBe("untergrenze");
  });

  it("ohne Druck gibt es keinen Grundabschlag fuers Listen (Faktor 1,00)", () => {
    expect(abloeseKern({ marktwert: 40, bracketFaktor: 1, restSaisons: 2 }).faktoren.abgabedruck).toBe(1);
    expect(abloeseKern({ marktwert: 40, bracketFaktor: 1, restSaisons: 2, abgabedruck: 0 }).richtpreis).toBe(40);
  });

  it("Vertrag zu Ende: ablösefrei, 0 C", () => {
    const e = abloeseKern({ marktwert: 40, bracketFaktor: 1.5, restSaisons: 0 });
    expect(e.abloesefrei).toBe(true);
    expect(e.richtpreis).toBe(0);
    expect(abloeseHoverText(e)).toContain("ablösefrei");
  });

  it("Deckel 2,0 x MW und Untergrenze 0,5 x MW bei zwei und mehr Saisons (ohne Druck)", () => {
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 5, restSaisons: 3, nachfrage: 1.4 }).richtpreis).toBe(20);
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 0.3, restSaisons: 3 }).richtpreis).toBe(6.5);
    expect(abloeseKern({ marktwert: 10, bracketFaktor: 0.3, restSaisons: 3, wechselwunsch: true, nachfrage: 0.9 }).richtpreis).toBe(5);
  });

  it("bei kurzem Vertrag fällt die Untergrenze auf 0,10 x MW", () => {
    const e = abloeseKern({ marktwert: 10, bracketFaktor: 0.3, restSaisons: 0.05, wechselwunsch: true });
    expect(e.richtpreis).toBe(1);
    expect(e.begrenztDurch).toBe("untergrenze");
  });

  it("Untergrenze 35 % der Restgehaelter hebt teure lange Vertraege an", () => {
    const e = abloeseKern({ marktwert: 10, bracketFaktor: 0.3, restSaisons: 1.9, jahresgehalt: 12, wechselwunsch: true, nachfrage: 0.9 });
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
    for (const w of ["Marktwert", "Bracket", "Vertrag", "Abgabedruck", "Nachfrage", "Wechselwunsch", "bisherigen Preis"]) expect(t).toContain(w);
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
