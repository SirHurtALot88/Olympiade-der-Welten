import { describe, expect, it } from "vitest";

import { resolvePlayerEconomyContract, spielerWirtschaftGemerkt } from "@/lib/foundation/player-economy-contract";

const spieler = {
  id: "player-gemerkt",
  marketValue: 30,
  salaryDemand: 6,
  coreStats: { pow: 72, spe: 55, men: 61, soc: 40 },
  disciplineRatings: { a: 65, b: 45, c: 25 },
};

describe("spielerWirtschaftGemerkt", () => {
  it("liefert dasselbe wie die direkte Rechnung und rechnet je Spieler-Objekt nur einmal", () => {
    const erst = spielerWirtschaftGemerkt(spieler);
    expect(erst).toEqual(resolvePlayerEconomyContract({ player: spieler }));
    expect(spielerWirtschaftGemerkt(spieler)).toBe(erst);
  });

  it("rechnet neu, wenn sich am Spieler etwas aendert", () => {
    const veraenderlich = { ...spieler };
    const vorher = spielerWirtschaftGemerkt(veraenderlich);
    veraenderlich.marketValue = 50;
    const nachher = spielerWirtschaftGemerkt(veraenderlich);
    expect(nachher).toEqual(resolvePlayerEconomyContract({ player: veraenderlich }));
    expect(nachher.marketValue).not.toBe(vorher.marketValue);
  });
});
