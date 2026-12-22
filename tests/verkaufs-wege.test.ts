/**
 * VERKAUFSWEGE (22.12., Stempel `verkaufsWege`): Chance, Wurf, Gebuehr und Stempel.
 */
import { describe, expect, it } from "vitest";

import { abloeseKern } from "@/lib/market/abloese-modell";
import { listeFindet, verkaufsChanceAus, vermittlerFindet, vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { stempleVerkaufsWege, stempleVerkaufsWegeNeuesSpiel, verkaufsWegeFuer } from "@/lib/resolve/verkaufs-wege";

const chance = (teil: Partial<Parameters<typeof verkaufsChanceAus>[0]> = {}) =>
  verkaufsChanceAus({ nachfrage: { liga: 8, auslandStamm: 8, auslandBreite: 50 }, alter: 24, gehalt: 3, verkaufswert: 20, star: false, ...teil });

describe("Chance", () => {
  it("normaler Stammspieler: Vermittler etwa 75 bis 90 %, Liste die Haelfte bis zwei Drittel davon", () => {
    const c = chance();
    expect(c.vermittler).toBeGreaterThanOrEqual(0.75);
    expect(c.vermittler).toBeLessThanOrEqual(0.9);
    expect(c.liste / c.vermittler).toBeGreaterThanOrEqual(0.5);
    expect(c.liste / c.vermittler).toBeLessThanOrEqual(0.68);
  });
  it("gefragt 95 %, teuer und alt deutlich darunter, ohne Interessenten 0", () => {
    expect(chance({ nachfrage: { liga: 20, auslandStamm: 40, auslandBreite: 20 } }).vermittler).toBe(0.95);
    expect(chance({ nachfrage: { liga: 0, auslandStamm: 9, auslandBreite: 60 }, alter: 39, gehalt: 27, verkaufswert: 31 }).vermittler).toBeLessThan(0.3);
    expect(chance({ nachfrage: { liga: 0, auslandStamm: 0, auslandBreite: 0 } })).toEqual({ vermittler: 0, liste: 0, gefragt: false });
  });
  it("„gefragt“ (Liste bis 110 %) ist nur ein Star mit mehreren Interessenten", () => {
    expect(chance().gefragt).toBe(false);
    expect(chance({ star: true }).gefragt).toBe(true);
    expect(chance({ star: true, nachfrage: { liga: 1, auslandStamm: 0, auslandBreite: 5 } }).gefragt).toBe(false);
  });
});

function stand(gewertet: number) {
  const ids = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);
  return {
    season: { id: "season-1", matchdayIds: ids },
    matchdayState: { matchdayId: ids[gewertet] ?? null },
    disciplines: [],
    seasonState: {
      seasonId: "season-1",
      verkaufsWege: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", saat: 7 },
      matchdayResults: [],
      disciplineResults: [],
    },
  } as never;
}

describe("Wurf", () => {
  const anteil = (pruefe: (id: string) => boolean) => {
    let n = 0;
    for (let i = 0; i < 4000; i += 1) n += pruefe(`spieler-${i}`) ? 1 : 0;
    return n / 4000;
  };
  it("gezeigt = gebucht: beim ersten Fragen 70 % der Vermittler-Chance, die Liste wenig", () => {
    const c = { vermittler: 0.8, liste: 0.5, gefragt: false };
    const s = stand(0);
    expect(anteil((id) => vermittlerFindet(s, id, c))).toBeCloseTo(0.8 * 0.7, 1);
    expect(anteil((id) => listeFindet(s, id, c))).toBeLessThan(0.12);
  });
  it("derselbe Spieler bekommt bei jedem Nachfragen dieselbe Antwort", () => {
    const c = { vermittler: 0.5, liste: 0.3, gefragt: false };
    expect(vermittlerFindet(stand(0), "a", c)).toBe(vermittlerFindet(stand(0), "a", c));
  });
});

describe("letztes Vertragsjahr", () => {
  const wert = (restSaisons: number, vertragsBoden: boolean) => abloeseKern({ normal: true, vertragsBoden, marktwert: 100, bracketFaktor: 1, restSaisons }).richtpreis;
  it("im Winterfenster nicht unter 65 % vom Marktwert (ohne die Regel 50 %)", () => {
    expect(wert(0.5, false)).toBe(50);
    expect(wert(0.5, true)).toBe(65);
  });
  it("Saisonbeginn und lange Vertraege bleiben, ausgelaufen ist weiter abloesefrei", () => {
    expect(wert(1, true)).toBe(75);
    expect(wert(2, true)).toBe(100);
    expect(wert(0, true)).toBe(0);
  });
});

describe("Gebuehr", () => {
  it("8 % vom Preis", () => expect(vermittlerGebuehrAuf(20)).toBe(1.6));
});

describe("Stempel", () => {
  const basis = { season: { id: "season-1", matchdayIds: [] }, seasonState: { seasonId: "season-1" } } as never;
  it("neues Spiel: neu mit eigener Saat; die Saat ueberlebt das Laden", () => {
    const neu = stempleVerkaufsWegeNeuesSpiel(basis) as any;
    expect(neu.seasonState.verkaufsWege.ursprung).toBe("neu");
    expect(typeof neu.seasonState.verkaufsWege.saat).toBe("number");
    expect((stempleVerkaufsWege(neu) as any).seasonState.verkaufsWege.saat).toBe(neu.seasonState.verkaufsWege.saat);
    expect(verkaufsWegeFuer(neu)).toBe("neu");
  });
  it("laufender Spielstand bleibt alt", () => {
    expect(verkaufsWegeFuer(stempleVerkaufsWege(basis) as never)).toBe("alt");
  });
});
