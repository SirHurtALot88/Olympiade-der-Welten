import { describe, expect, it } from "vitest";

import type { PlayerBaselineRecord } from "@/lib/data/olyDataTypes";
import { calculatePlayerBaselineChecksum } from "@/lib/players/player-baseline-service";

const basis = {
  playerId: "player-pruefsumme",
  name: "Pruef",
  race: "Elf",
  className: "Mage",
  subclasses: ["b", "a"],
  traits: [],
  traitsPositive: [],
  traitsNegative: [],
  attributes: { power: 40 },
  marketValue: 10,
  salary: 2,
  seasonZeroEconomy: null,
  bracket: null,
  disciplineRatings: { x: 1 },
} as unknown as PlayerBaselineRecord;

describe("gemerkte Baseline-Pruefsumme", () => {
  it("gleicher Inhalt gibt dieselbe Pruefsumme, geaenderter Inhalt eine andere", () => {
    const erst = calculatePlayerBaselineChecksum(basis);
    expect(calculatePlayerBaselineChecksum({ ...basis })).toBe(erst);
    const veraenderlich = { ...basis } as PlayerBaselineRecord;
    veraenderlich.marketValue = 11;
    expect(calculatePlayerBaselineChecksum(veraenderlich)).not.toBe(erst);
    veraenderlich.marketValue = 10;
    expect(calculatePlayerBaselineChecksum(veraenderlich)).toBe(erst);
  });
});
