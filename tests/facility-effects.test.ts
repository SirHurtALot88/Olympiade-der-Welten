import { describe, expect, it } from "vitest";

import type { GameState, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import { FACILITY_CATALOG } from "@/lib/facilities/facility-catalog";
import {
  applyRecoveryFacilityModifiers,
  applyTrainingXpFacilityModifiers,
  applyUpgradeCostFacilityModifiers,
  calculateFacilityIncome,
  calculateFacilityUpkeep,
  getAnalyticsForecastQuality,
  getRecoveryTrainingFatigueReductionPct,
  getScoutingConfidence,
  getTeamFacilityState,
} from "@/lib/facilities/facility-effects";

function facilities(entries: TeamFacilityCollection["facilities"]): TeamFacilityCollection {
  return { facilities: entries };
}

function gameStateWithFacilities(teamFacilities?: GameState["seasonState"]["teamFacilities"]): GameState {
  return {
    season: { id: "season-1", name: "Season 1", year: 1, currentMatchday: 1, matchdayIds: ["matchday-1"] },
    seasonState: { seasonId: "season-1", schedule: [], standings: {}, teamFacilities },
    matchdayState: { matchdayId: "matchday-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [],
    teamIdentities: [],
    players: [],
    disciplines: [],
    rosters: [],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    mappingReport: {
      mappingSource: "test",
      teamSource: "test",
      generatedAt: "2026-06-11T00:00:00.000Z",
      processedMappingRows: 0,
      importedPlayerCount: 0,
      matchedRosterCount: 0,
      teamsWithoutPlayers: [],
      mappingRowsWithoutPlayerMatch: [],
      duplicateMappedPlayers: [],
      unknownTeamCodes: [],
      duplicateTeamCodes: [],
      unmappedPlayers: [],
      warnings: [],
      teamCount: 0,
    },
  };
}

describe("facility effects", () => {
  it("defines the V1 facility catalog centrally", () => {
    expect(FACILITY_CATALOG.map((entry) => entry.facilityId)).toEqual([
      "training_center",
      "recovery_center",
      "scouting_office",
      "analytics_room",
      "fan_shop",
      "marketing_center",
      "arena_upgrade",
      "academy",
      "specialist_wing",
    ]);
    expect(FACILITY_CATALOG.every((entry) => entry.maxLevel === 5 && entry.levels.length === 5)).toBe(true);
  });

  it("level 0 creates no effects and missing save facility source does not crash", () => {
    const teamFacilities = getTeamFacilityState(gameStateWithFacilities(), "T-O");

    expect(applyTrainingXpFacilityModifiers(100, teamFacilities).after).toBe(100);
    expect(calculateFacilityUpkeep(teamFacilities)).toBe(0);
    expect(calculateFacilityIncome(teamFacilities)).toBe(0);
    expect(teamFacilities.facilities.training_center.conditionPct).toBe(100);
    expect(teamFacilities.facilities.training_center.disabledReason).toBe("not_built");
  });

  it("disabled built facilities provide no upkeep, income or effects", () => {
    const teamFacilities = facilities({
      training_center: { level: 3, enabled: false, disabledReason: "facility_upkeep_unpaid" },
      fan_shop: { level: 3, enabled: false, disabledReason: "facility_upkeep_unpaid" },
      academy: { level: 3, enabled: false, disabledReason: "facility_upkeep_unpaid" },
    });

    expect(applyTrainingXpFacilityModifiers(100, teamFacilities).after).toBe(100);
    expect(calculateFacilityUpkeep(teamFacilities)).toBe(0);
    expect(calculateFacilityIncome(teamFacilities)).toBe(0);
    expect(applyUpgradeCostFacilityModifiers("power", "D", 100, teamFacilities).costAfterFacility).toBe(100);
  });

  it("training center increases only Base Training XP", () => {
    const teamFacilities = facilities({ training_center: { level: 2, enabled: true } });
    const base = applyTrainingXpFacilityModifiers(100, teamFacilities);
    const performanceXp = 50;

    // Fix B: training_center-Modifier gespiegelt auf die REAL angewandten Werte [14,28,42,56,70] %.
    // L2 = +28 % (vorher fälschlich als +9 % angezeigt, obwohl organisch +28 % angewandt wurde).
    expect(base.modifierPct).toBe(28);
    expect(base.after).toBe(128);
    expect(base.after + performanceXp).toBe(178);
  });

  it("skaliert die Wirkung unterhalb der Schwelle und faellt bei kaputt auf null", () => {
    // Volle Wirkung gilt bis zum Zustand 80 (FACILITY_CONDITION_WARNING); darunter faellt sie
    // linear: Effizienz = Zustand / 80. Bei Zustand 40 also die Haelfte.
    const wornFacilities = facilities({ training_center: { level: 2, enabled: true, conditionPct: 40 } });
    const brokenFacilities = facilities({ training_center: { level: 2, enabled: true, conditionPct: 0 } });

    // L2 = 28 % Basis × 50 % Effizienz (Zustand 40 von 80) = 14 % → after 114.
    expect(applyTrainingXpFacilityModifiers(100, wornFacilities).modifierPct).toBe(14);
    expect(applyTrainingXpFacilityModifiers(100, wornFacilities).after).toBe(114);
    expect(applyTrainingXpFacilityModifiers(100, brokenFacilities).after).toBe(100);

    // Genau auf der Schwelle noch volle Wirkung, einen Punkt darunter nicht mehr.
    expect(applyTrainingXpFacilityModifiers(100, facilities({ training_center: { level: 2, enabled: true, conditionPct: 80 } })).modifierPct).toBe(28);
    expect(applyTrainingXpFacilityModifiers(100, facilities({ training_center: { level: 2, enabled: true, conditionPct: 79 } })).modifierPct).toBeLessThan(28);
  });

  /**
   * DIE LEITER WURDE ANGEHOBEN (2026-08-15) — Chris: „aber ja die leiter muss angehoben werden".
   *
   * Sie stand auf [0,2,4,6,9,12] mit dem Kommentar „exakt auf `BASE_MATCHDAY_RECOVERY = 20`
   * abgestimmt". Die Basis wurde im August auf 28 angehoben, die Leiter nicht — L5 gab damit nur
   * noch das 1,43-fache statt des gemeinten 1,6-fachen, und der Ausbau lohnte sich immer weniger,
   * je besser die Grunderholung wurde. Gemessen brachte die alte Leiter bei vollem Ausbau 1,09
   * verhinderte Verletzungen je Team bei 131 Baukosten.
   *
   * Neu: [0,4,8,13,18,24]. Die Tests rechnen weiter mit der Basis 20 als Eingabe, weil sie die
   * FUNKTION pruefen und nicht die Produktionskonstante — der Aufschlag ist derselbe, egal worauf
   * er kommt.
   */
  it("recovery center adds flat bonus on top of base recovery", () => {
    const result = applyRecoveryFacilityModifiers(20, facilities({ recovery_center: { level: 3, enabled: true } }));

    expect(result.flatBonus).toBe(13);
    expect(result.after).toBe(33);
  });

  it("recovery center reduces training fatigue load proportional to flat bonus vs basis 20", () => {
    expect(getRecoveryTrainingFatigueReductionPct(facilities({ recovery_center: { level: 5, enabled: true } }))).toBe(60);
    expect(getRecoveryTrainingFatigueReductionPct(facilities({ recovery_center: { level: 0, enabled: false } }))).toBe(0);
  });

  it("recovery center uses tiered flat bonus by level", () => {
    const levels = [0, 1, 2, 3, 4, 5] as const;
    const expectedTotals = [20, 24, 28, 33, 38, 44];

    for (const level of levels) {
      const result = applyRecoveryFacilityModifiers(
        20,
        facilities({ recovery_center: { level, enabled: level > 0 } }),
      );
      expect(result.after).toBe(expectedTotals[level]);
    }
  });

  it("fan shop and arena upgrade generate season income", () => {
    const teamFacilities = facilities({
      fan_shop: { level: 2, enabled: true },
      arena_upgrade: { level: 1, enabled: true },
    });

    // BALANCE (2026-07): Fan-Shop L2 = 7.8, Arena-Basis L1 = 2.4 (siehe Katalog-Kommentar in
    // facility-catalog.ts). Ohne Beliebtheits-Faktor (Default 1.0) also 7.8 (fan_shop L2) +
    // 2.4 (arena L1) = 10.2.
    expect(calculateFacilityIncome(teamFacilities)).toBe(10.2);
  });

  it("scales only arena income by the Beliebtheit factor, fan shop stays flat", () => {
    const teamFacilities = facilities({
      fan_shop: { level: 2, enabled: true },
      arena_upgrade: { level: 1, enabled: true },
    });

    // Fan-Shop 7.8 flach + Arena 2.4 × 1.2 = 2.88 → 10.68.
    expect(calculateFacilityIncome(teamFacilities, { arenaPopularityFactor: 1.2 })).toBe(10.68);
    // Schwaches Team: Arena 2.4 × 0.5 = 1.2 → 7.8 + 1.2 = 9.0.
    expect(calculateFacilityIncome(teamFacilities, { arenaPopularityFactor: 0.5 })).toBe(9.0);
  });

  it("sums upkeep correctly", () => {
    const teamFacilities = facilities({
      training_center: { level: 1, enabled: true },
      fan_shop: { level: 3, enabled: true },
    });

    expect(calculateFacilityUpkeep(teamFacilities)).toBe(2.2);
  });

  it("academy reduces only F/E/D upgrade costs and not S/S+", () => {
    const teamFacilities = facilities({ academy: { level: 5, enabled: true } });

    expect(applyUpgradeCostFacilityModifiers("power", "D", 100, teamFacilities).costAfterFacility).toBe(85);
    expect(applyUpgradeCostFacilityModifiers("power", "S", 100, teamFacilities).costAfterFacility).toBe(100);
    expect(applyUpgradeCostFacilityModifiers("power", "S+", 100, teamFacilities).costAfterFacility).toBe(100);
  });

  it("specialist wing affects only the active attribute group", () => {
    const teamFacilities = facilities({
      specialist_wing: { level: 5, enabled: true, activeVariant: "agility_track" },
    });

    expect(applyUpgradeCostFacilityModifiers("speed", "B", 100, teamFacilities).costAfterFacility).toBe(88);
    expect(applyUpgradeCostFacilityModifiers("power", "B", 100, teamFacilities).costAfterFacility).toBe(100);
  });

  // S1: Der Unterhaltsrabatt des Specialist Wing ist ersatzlos entfallen — der Flügel hat jetzt genau
  // einen Effekt (die Trainings-Fokusachse) und ist damit bepreisbar. Details in
  // tests/specialist-wing-focus-axis.test.ts.
  it("specialist wing does NOT reduce facility upkeep any more", () => {
    const teamFacilities = facilities({
      training_center: { level: 5, enabled: true },
      specialist_wing: { level: 5, enabled: true, activeVariant: "agility_track" },
    });

    // Trainingszentrum L5 (5.5) + Specialist Wing L5 (4.2) = 9.7, ungerabattet.
    expect(calculateFacilityUpkeep(teamFacilities)).toBe(9.7);
  });

  it("scouting and analytics expose information quality without performance bonuses", () => {
    const teamFacilities = facilities({
      scouting_office: { level: 3, enabled: true },
      analytics_room: { level: 4, enabled: true },
    });

    expect(getScoutingConfidence(teamFacilities).level).toBe(3);
    expect(getAnalyticsForecastQuality(teamFacilities).level).toBe(4);
    expect(applyTrainingXpFacilityModifiers(100, teamFacilities).after).toBe(100);
  });

  it("facilities provide no direct attribute bonuses", () => {
    const source = FACILITY_CATALOG.map((entry) => `${entry.effectType} ${entry.effectDescription}`).join(" ");

    expect(source).not.toMatch(/attribute bonus|direct attribute|\\+\\d+ attribute/i);
  });
});
