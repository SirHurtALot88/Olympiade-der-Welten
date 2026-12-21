/**
 * KAUF HALTBAR im Planer (Stempel `kaufHaltbar`, 21.12.): das Handgeld gehoert zum Paket aus Abloese, Handgeld und Gehalt. Es zaehlt gegen Kasse und Abloese-Topf (`feeCap`), und die Kasse sinkt um beides.
 * Ohne Handgeld (Feld fehlt) bleibt der Planer bit-gleich.
 */
import { describe, expect, it } from "vitest";

import { buildOrganicSquadPlan, type OrganicSquadPlanInput } from "@/lib/ai/organic-squad/draft-builder";
import type { CoreAxis, OrganicDiscipline, OrganicPlayerView } from "@/lib/ai/organic-squad/types";
import { deriveUtilityWeights } from "@/lib/ai/organic-squad/weights";

const DISCIPLINES: OrganicDiscipline[] = [{ id: "tdm", category: "power" }];
const AXIS: Record<CoreAxis, number> = { pow: 0.4, spe: 0.2, men: 0.2, soc: 0.2 };
const spieler = (id: string, mw: number, extra: Partial<OrganicPlayerView> = {}): OrganicPlayerView => ({
  playerId: id, pow: 70, spe: 70, men: 70, soc: 70, disciplineRatings: { tdm: 70 }, marketValue: mw, salary: 2, ...extra,
});

function plan(kandidaten: OrganicPlayerView[], feeCap: number, cash = 200) {
  const start = Array.from({ length: 10 }, (_, i) => spieler(`s${i}`, 10));
  const input: OrganicSquadPlanInput = {
    startingSquad: start,
    candidates: kandidaten,
    identityAxisWeights: AXIS,
    disciplines: DISCIPLINES,
    economy: {
      cash, cashBuffer: 5, salaryTotal: 20, boardRisk: 0.3, expectedPrize: 0, sponsorIncome: 0, facilityNet: 0, netTransfer: 0, feeCap, salaryCap: 100,
      weights: deriveUtilityWeights({ ambition: 60, finances: 50, boardConfidence: 50, harmony: 50, playerOpt: 11 }, {}),
    },
  };
  return buildOrganicSquadPlan(input);
}

describe("Planer: Handgeld zaehlt zur Abloese", () => {
  it("ein Kandidat, dessen Abloese plus Handgeld ueber dem Topf liegt, wird nicht gekauft", () => {
    const ergebnis = plan([spieler("teuer", 10, { handgeld: 5 })], 12);
    expect(ergebnis.decisions.map((d) => d.playerId)).not.toContain("teuer");
  });
  it("derselbe Kandidat ohne Handgeld passt in den Topf", () => {
    const ergebnis = plan([spieler("ok", 10)], 12);
    expect(ergebnis.decisions.map((d) => d.playerId)).toContain("ok");
  });
  it("die Kasse sinkt um Abloese und Handgeld", () => {
    const mit = plan([spieler("a", 10, { handgeld: 3 })], 50);
    const ohne = plan([spieler("a", 10)], 50);
    expect(mit.decisions).toHaveLength(ohne.decisions.length);
    if (mit.decisions.length > 0) expect(ohne.finalCash - mit.finalCash).toBeCloseTo(3 * mit.decisions.length, 6);
  });
});

describe("Planer: zuerst auffuellen (fuellenZuerst)", () => {
  function kaderplanLauf(fuellenZuerst: boolean) {
    const start = Array.from({ length: 11 }, (_, i) => spieler(`s${i}`, 10, { salary: 2.5 }));
    const stars = Array.from({ length: 4 }, (_, i) => spieler(`star${i}`, 40, { salary: 9, pow: 95, spe: 95, men: 95, soc: 95, disciplineRatings: { tdm: 95 } }));
    const mitte = Array.from({ length: 10 }, (_, i) => spieler(`mid${i}`, 15, { salary: 5.5 }));
    const fueller = Array.from({ length: 10 }, (_, i) => spieler(`fue${i}`, 8, { salary: 2 }));
    const weights = deriveUtilityWeights({ ambition: 60, finances: 50, boardConfidence: 50, harmony: 50, playerOpt: 14 }, {});
    const input: OrganicSquadPlanInput = {
      startingSquad: start,
      candidates: [...stars, ...mitte, ...fueller],
      identityAxisWeights: AXIS,
      disciplines: DISCIPLINES,
      economy: {
        cash: 400, cashBuffer: 5, salaryTotal: 27.5, boardRisk: 0.3, expectedPrize: 0, sponsorIncome: 0, facilityNet: 0, netTransfer: 0, weights: { ...weights, optTarget: 14 },
        // Gehaltsrahmen eines armen Klubs: nur 15 C Gehalt sind noch frei, Abloese ist reichlich da.
        kaufGrenze: (_rosterBefore: number, spentFee: number, spentSalary: number) => ({ fee: 400 - spentFee, salary: 15 - spentSalary }),
        ...(fuellenZuerst ? { fuellenZuerst: true } : {}),
      },
      kaderplan: {},
    };
    return buildOrganicSquadPlan(input);
  }
  it("mit der Regel erreicht das Team das Ziel von 14 innerhalb des Gehaltsrahmens", () => {
    const ergebnis = kaderplanLauf(true);
    expect(ergebnis.finalSquad.length).toBe(14);
    expect(ergebnis.finalSalaryTotal - 27.5).toBeLessThanOrEqual(15 + 1e-9);
  });
  it("die Regel fuellt mindestens so weit auf wie der alte Kaderplan und nimmt dafuer nicht mehr Gehalt (alt: 13 Plaetze zum Marktmedian-Gehalt, 40,5)", () => {
    const neu = kaderplanLauf(true);
    const alt = kaderplanLauf(false);
    expect(neu.finalSquad.length).toBeGreaterThanOrEqual(alt.finalSquad.length);
    expect(neu.finalSalaryTotal).toBeLessThanOrEqual(alt.finalSalaryTotal + 1e-9);
  });
});

describe("Planer: Polster-Bedarf des Gehalts ueber die Laufzeit", () => {
  it("ein Gehalt ueber den festen Einnahmen bindet Polster aus dem Abloese-Topf; ohne Feld nichts", () => {
    const start = Array.from({ length: 10 }, (_, i) => spieler(`s${i}`, 10, { salary: 3 }));
    const lauf = (haltbarKauf?: { feste: number; laufzeit: number }) =>
      buildOrganicSquadPlan({
        startingSquad: start,
        candidates: [spieler("teuer", 10, { salary: 8 })],
        identityAxisWeights: AXIS,
        disciplines: DISCIPLINES,
        economy: {
          cash: 200, cashBuffer: 5, salaryTotal: 30, boardRisk: 0.3, expectedPrize: 0, sponsorIncome: 0, facilityNet: 0, netTransfer: 0, feeCap: 30, salaryCap: 100,
          weights: deriveUtilityWeights({ ambition: 60, finances: 50, boardConfidence: 50, harmony: 50, playerOpt: 11 }, {}),
          ...(haltbarKauf ? { haltbarKauf } : {}),
        },
      });
    // feste Einnahmen 32: das Gehalt 8 liegt zu 6 darueber, bei Laufzeit 3 sind das 12 Polster zusaetzlich zur Abloese 10: 22 <= 30 passt.
    expect(lauf({ feste: 32, laufzeit: 3 }).decisions.map((d) => d.playerId)).toContain("teuer");
    // Laufzeit 5: 24 + 10 = 34 > 30, der Kauf faellt durch.
    expect(lauf({ feste: 32, laufzeit: 5 }).decisions.map((d) => d.playerId)).not.toContain("teuer");
    expect(lauf().decisions.map((d) => d.playerId)).toContain("teuer");
  });
});
