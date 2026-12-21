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
