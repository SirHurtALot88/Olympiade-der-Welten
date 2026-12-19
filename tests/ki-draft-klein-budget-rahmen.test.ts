/**
 * KI-DRAFT KLEIN-BUDGET (Stempel `kiDraftKleinBudget`, 18.12.): Ein Team mit kleinem Startgeld (P-I, 165 bei 40 Teams) nahm mit dem
 * ersten Pick den schwaechsten Spieler der Liga, weil der Kaderplan alle Plaetze bis Opt nur mit Fuellern trug und der erste Platz
 * dann nicht zum Platzpreis kaufbar war. Neu: der Rahmen plant weniger Plaetze (nie unter Kader 10), dafuer den ersten zum Platzpreis.
 */
import { describe, expect, it } from "vitest";

import {
  createOrganicPlanStepState,
  KADERPLAN_PLATZ_MIN_MW,
  KLEIN_BUDGET_PLAN_KADER_MIN,
  kaderplanRahmen,
  organicBuyStep,
  type OrganicSquadPlanInput,
} from "@/lib/ai/organic-squad/draft-builder";
import type { CoreAxis, OrganicDiscipline, OrganicPlayerView } from "@/lib/ai/organic-squad/types";
import { deriveUtilityWeights } from "@/lib/ai/organic-squad/weights";

const DISCIPLINES: OrganicDiscipline[] = [
  { id: "tdm", category: "power" },
  { id: "tennis", category: "mental" },
  { id: "spurt", category: "speed" },
];
const AXIS: Record<CoreAxis, number> = { pow: 0.4, spe: 0.3, men: 0.2, soc: 0.1 };

function spieler(id: string, wert: number): OrganicPlayerView {
  const q = 1 + wert * 1.6;
  return {
    playerId: id,
    pow: q, spe: q, men: q, soc: q,
    disciplineRatings: { tdm: q, tennis: q, spurt: q },
    marketValue: wert,
    salary: wert / 4,
  };
}

/** 40 Teams, leerer Kader, Opt 14, Kasse 165: wie P-I. Pool: wenige Fueller (2,5 bis 11,9), dicht darueber viele Platzspieler ab 12 (wie die Liste der 2984 Spieler). */
function poorTeam(kleinBudgetPlan: boolean): OrganicSquadPlanInput {
  const fueller = Array.from({ length: 60 }, (_, i) => spieler(`f${i}`, 2.5 + (i * 9.4) / 60));
  const platz = Array.from({ length: 2400 }, (_, i) => spieler(`p${i}`, 12 + 12 * (i / 2400) ** 2));
  const candidates = [...fueller, ...platz];
  const weights = deriveUtilityWeights({ ambition: 50, finances: 50, boardConfidence: 50, harmony: 50, playerOpt: 14 }, {});
  return {
    startingSquad: [],
    candidates,
    identityAxisWeights: AXIS,
    disciplines: DISCIPLINES,
    economy: {
      cash: 165,
      cashBuffer: 9.76,
      salaryTotal: 0,
      boardRisk: 0.3,
      expectedPrize: 0,
      sponsorIncome: 0,
      facilityNet: 0,
      netTransfer: 0,
      solvencyFloor: 9.76,
      weights,
      rosterMin: 8,
      platzPreise: candidates.map((c) => c.marketValue).sort((a, b) => a - b),
      platzWettbewerb: 40,
      ...(kleinBudgetPlan ? { kleinBudgetPlan: true } : {}),
    },
    draftSeed: "klein-budget",
    kaderplan: { gmOptGesenkt: false },
  };
}

describe("Kaderplan-Rahmen bei kleinem Budget", () => {
  it("Ausgangslage: der alte Rahmen traegt den ersten Platz nicht zum Platzpreis", () => {
    const input = poorTeam(false);
    expect(input.economy.weights.optTarget).toBe(14);
    const rahmen = kaderplanRahmen(input, createOrganicPlanStepState(input));
    expect(rahmen.plaetze).toBe(0);
    const erster = organicBuyStep(input, createOrganicPlanStepState(input), { topN: 1 });
    expect(erster.kind).toBe("buy");
    expect(erster.best!.marketValue).toBeLessThan(KADERPLAN_PLATZ_MIN_MW);
  });

  it("neu: der Rahmen plant mindestens Kader 10 zum Platzpreis, der erste Pick ist ein Platzspieler", () => {
    const input = poorTeam(true);
    const rahmen = kaderplanRahmen(input, createOrganicPlanStepState(input));
    expect(rahmen.plaetze).toBeGreaterThanOrEqual(KLEIN_BUDGET_PLAN_KADER_MIN);
    expect(rahmen.fuellerSperre).toBe(false);
    const erster = organicBuyStep(input, createOrganicPlanStepState(input), { topN: 1 });
    expect(erster.kind).toBe("buy");
    expect(erster.best!.marketValue).toBeGreaterThanOrEqual(KADERPLAN_PLATZ_MIN_MW);
  });

  it("ein reiches Team rechnet mit und ohne Schalter gleich", () => {
    const arm = poorTeam(false);
    const reich = (an: boolean): OrganicSquadPlanInput => ({ ...arm, economy: { ...arm.economy, cash: 1500, ...(an ? { kleinBudgetPlan: true } : {}) } });
    const a = kaderplanRahmen(reich(false), createOrganicPlanStepState(reich(false)));
    const b = kaderplanRahmen(reich(true), createOrganicPlanStepState(reich(true)));
    expect(b).toEqual(a);
  });
});
