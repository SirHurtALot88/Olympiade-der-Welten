/**
 * MORAL UND FORM ZAEHLEN MEHR (M10, Teil "staerke" der Regel `menschenRegel`): ohne den Teil Zeichen fuer Zeichen wie vorher,
 * mit ihm die staerkere, weich auslaufende Kurve; Anzeige, Legacy-Wertung und Arena lesen dieselbe Funktion.
 */
import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueFormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import {
  buildFormMoralMultipliers,
  buildFormWirkungMap,
  calculateFormMoralSignal,
  formMoralStaerkeAktiv,
  FORM_MORAL_STAERKE_ZAHLEN,
} from "@/lib/morale/form-moral-modifikator";
import { MENSCHEN_TEILE, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

const AB_1 = [{ ab: null, format: "neu" as const }];

function stand(teile: string[] | null, form: number, moral: number, extra: { aus?: string[] } = {}): GameState {
  return {
    season: { id: "season-1", matchdayIds: ["md1"] },
    rosters: [{ id: "r1", teamId: "A", playerId: "p1" }],
    players: [{ id: "p1", name: "P1", fatigue: 0 }],
    playerFormState: [{ playerId: "p1", form, lastSeasonId: "season-1", verlauf: [] }],
    playerMoraleState: [{ playerId: "p1", teamId: "A", morale: moral }],
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      menschenRegel: teile ? { seasonId: "season-1", wechsel: AB_1, ursprung: "neu", teile, ...extra } : null,
    },
  } as unknown as GameState;
}

const mitTeil = (form: number, moral: number) => calculateFormMoralSignal({ form, morale: moral, dosisPct: 1, staerke: true });

afterEach(() => {
  delete process.env.OLY_MENSCHEN;
});

describe("Stempel", () => {
  it("nur ein neues Spiel bekommt den Teil; ohne Teil bleibt alles wie vorher", () => {
    expect(MENSCHEN_TEILE).toContain("staerke");
    const neu = stempleMenschenRegelNeuesSpiel(stand(null, 80, 100));
    expect(formMoralStaerkeAktiv(neu)).toBe(true);
    for (const alt of [stand(null, 80, 100), stand(["form", "gespraech"], 80, 100), stand(["staerke"], 80, 100, { aus: ["staerke"] })]) {
      expect(formMoralStaerkeAktiv(alt)).toBe(false);
      expect(buildFormMoralMultipliers(alt, "A").get("p1")).toMatchObject({ formPct: 2, moralePct: 0.667, multiplier: 1.02667 });
    }
  });

  it("Notbremse OLY_MENSCHEN=aus-sofort wirkt sofort", () => {
    process.env.OLY_MENSCHEN = "aus-sofort";
    expect(formMoralStaerkeAktiv(stand(["staerke"], 80, 100))).toBe(false);
  });
});

describe("Kurve", () => {
  it("Mitte ist Form 50 und Moral 60; fehlende Werte zaehlen dort", () => {
    expect(mitTeil(50, 60).modifierPct).toBe(0);
    expect(calculateFormMoralSignal({ form: null, morale: null, staerke: true }).modifierPct).toBe(0);
  });

  it("eine Form-Stufe etwa 2,5 %, die Enden laufen weich aus", () => {
    expect(mitTeil(65, 60).formPct).toBeCloseTo(2.45, 1);
    expect(mitTeil(80, 60).formPct).toBeCloseTo(4.4, 1);
    expect(mitTeil(20, 60).formPct).toBeCloseTo(-4.4, 1);
    expect(mitTeil(100, 60).formPct).toBeGreaterThan(mitTeil(90, 60).formPct);
    expect(mitTeil(100, 60).formPct).toBeLessThan(FORM_MORAL_STAERKE_ZAHLEN.form.maxPct);
  });

  it("Moral: 40 Punkte Abstand knapp 4 %, nie ueber den Auslauf", () => {
    expect(mitTeil(50, 100).moralePct).toBeCloseTo(3.9, 1);
    expect(mitTeil(50, 20).moralePct).toBeCloseTo(-3.9, 1);
    expect(mitTeil(50, 80).moralePct).toBeCloseTo(2.35, 1);
    expect(mitTeil(50, 0).moralePct).toBeGreaterThan(-FORM_MORAL_STAERKE_ZAHLEN.moral.maxPct);
  });

  it("die Dosis bleibt der Regler (0 = aus)", () => {
    expect(calculateFormMoralSignal({ form: 80, morale: 100, dosisPct: 0, staerke: true }).modifierPct).toBe(0);
  });
});

describe("eine Zahl ueberall", () => {
  it("Anzeige = Arena-Multiplikator, Legacy-Form = Form-Anteil", () => {
    const gs = stand(["staerke"], 80, 90);
    const arena = buildFormMoralMultipliers(gs, "A").get("p1")!;
    const anzeige = baueFormMoralAnzeige(gs, "p1");
    expect(anzeige.gesamtPct).toBe(arena.modifierPct);
    expect(anzeige.mehrGewicht).toBe(true);
    expect(buildFormWirkungMap(gs, ["p1"])!.p1!.modifierPct).toBe(arena.formPct);
  });
});
